using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shell;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

partial class FrameWindow {
    // These sites have their own UI. Never give a site the app's host bridge or
    // local file mapping. Only a bundled directory entry can launch this window.
    record Site(string name,string[] urls);
    record SiteRequest(int index,int mirror,string title,string? accent=null,bool amoled=false);
    void ConnectSites(CoreWebView2 core,CoreWebView2Environment env) {
        Site[]? sites=null;
        core.WebMessageReceived+=(_,a)=>{
            if(a.Source!=origin+"index.html"+(test?"?test":""))return;
            var json=a.WebMessageAsJson;
            if(!json.StartsWith("{\"site\":",StringComparison.Ordinal)||json.Length>4096)return;
            try {
                using var doc=JsonDocument.Parse(json);
                var req=doc.RootElement.GetProperty("site").Deserialize<SiteRequest>();
                sites??=JsonSerializer.Deserialize<Site[]>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"ui","sites.json")))!;
                if(req==null||req.index<0||req.index>=sites.Length||req.title==null||req.title.Length>200)return;
                var site=sites[req.index];
                if(req.mirror<0||req.mirror>=site.urls.Length)return;
                Dispatcher.InvokeAsync(()=>OpenSite(site,req,env));
            } catch(Exception ex) when(ex is JsonException or IOException){
                MessageBox.Show(this,"The site directory could not be loaded.","FRAME");
            }
        };
    }

    void OpenSite(Site site,SiteRequest request,CoreWebView2Environment environment) {
        var uri=test?new Uri("https://control.example/cover.svg"):new Uri(site.urls[request.mirror]);
        if(uri.Scheme!="https"||!uri.IsDefaultPort||uri.UserInfo.Length!=0)return;
        var black=request.amoled ? Brushes.Black : new SolidColorBrush(Color.FromRgb(10,10,12));
        var accent=new SolidColorBrush(request.accent is string color && System.Text.RegularExpressions.Regex.IsMatch(color, @"\A#[a-fA-F0-9]{6}\z")
            ? (Color)ColorConverter.ConvertFromString(color) : Color.FromRgb(195,255,83));
        var pane=new DockPanel{LastChildFill=true};
        var bar=new DockPanel{Height=50,Background=black};
        var browser=new WebView2{DefaultBackgroundColor=request.amoled
            ? System.Drawing.Color.Black : System.Drawing.Color.FromArgb(255,10,10,12)};
        var window=new Window{Owner=this,Title=site.name+"  ·  FRAME",Icon=Icon,
            WindowStartupLocation=WindowStartupLocation.CenterOwner,Content=pane,Background=black,
            Width=Math.Min(ActualWidth,1380),Height=Math.Min(ActualHeight,900),MinWidth=680,MinHeight=430};
        var chrome=new WindowChrome{CaptionHeight=50,ResizeBorderThickness=new Thickness(6),
            GlassFrameThickness=new Thickness(0),UseAeroCaptionButtons=false};
        WindowChrome.SetWindowChrome(window,chrome);
        void Border(){
            var dpi=(uint)Math.Round(VisualTreeHelper.GetDpi(window).PixelsPerInchX);
            var inset=GetSystemMetricsForDpi(32,dpi)+GetSystemMetricsForDpi(92,dpi);
            pane.Margin=new Thickness(window.WindowStyle==WindowStyle.None?0:
                window.WindowState==WindowState.Maximized?inset*96.0/dpi:6);
        }
        window.StateChanged+=(_,_)=>Border();
        window.DpiChanged+=(_,_)=>Border();
        Border();
        DockPanel.SetDock(bar,Dock.Top);
        pane.Children.Add(bar);
        pane.Children.Add(browser);
        Button Control(string text,string label,Action action,Dock side=Dock.Left) {
            var b=new Button{Content=text,ToolTip=label,Padding=new Thickness(11,6,11,6),FontSize=14,
                Background=request.amoled ? black : new SolidColorBrush(Color.FromRgb(31,30,36)),
                BorderBrush=Brushes.DimGray,BorderThickness=new Thickness(request.amoled ? 1 : 0),
                Foreground=Brushes.White,VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(2,0,2,0)};
            b.Click+=(_,_)=>action();
            System.Windows.Automation.AutomationProperties.SetName(b,label);
            WindowChrome.SetIsHitTestVisibleInChrome(b,true);
            DockPanel.SetDock(b,side);
            bar.Children.Add(b);
            return b;
        }
        var caption=new TextBlock{Text=site.name+"  ·  "+uri.Host,TextTrimming=TextTrimming.CharacterEllipsis,
            Foreground=Brushes.White,FontSize=14,Margin=new Thickness(14,0,14,0),VerticalAlignment=VerticalAlignment.Center};
        Control("‹  Sites","Return to sites",window.Close).Foreground=accent;
        Control("←","Back",()=>{if(browser.CoreWebView2?.CanGoBack==true)browser.GoBack();});
        Control("→","Forward",()=>{if(browser.CoreWebView2?.CanGoForward==true)browser.GoForward();});
        Control("↻","Reload",()=>browser.CoreWebView2?.Reload());
        Control("×","Close",window.Close,Dock.Right);
        Control("□","Maximize or restore",()=>window.WindowState=window.WindowState==WindowState.Maximized?
            WindowState.Normal:WindowState.Maximized,Dock.Right);
        Control("−","Minimize",()=>window.WindowState=WindowState.Minimized,Dock.Right);
        bool closed=false;
        if(request.title.Length>0){
            var copy=Control("Copy title",request.title,()=>{
                try {Clipboard.SetText(request.title);caption.Text="Copied  ·  "+request.title;}
                catch(System.Runtime.InteropServices.COMException){caption.Text="Clipboard busy. Try again.";}
            },Dock.Right);
            copy.Foreground=accent;
            var fill=Control("Fill search","Fill the visible search box with "+request.title,()=>{},Dock.Right);
            fill.Click+=async (_,_)=>{
                if(browser.CoreWebView2==null)return;
                try {
                    // Only fill a visible search field after the user asks. Leave submission to them.
                    var found=await browser.CoreWebView2.ExecuteScriptAsync($$"""
                        (()=>{
                          const fields=document.querySelectorAll('input[type=search],input[role=searchbox],input[placeholder*="search" i],input[name=q],input[name=search]');
                          const field=Array.from(fields).find(f=>['text','search'].includes(f.type)&&!f.disabled&&!f.readOnly&&f.checkVisibility());
                          if(!field)return false;
                          field.focus();
                          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,{{JsonSerializer.Serialize(request.title)}});
                          field.dispatchEvent(new Event('input',{bubbles:true}));
                          return true;
                        })()
                        """);
                    caption.Text=found=="true"?site.name+"  ·  "+uri.Host:"Open the site’s search box or use Copy title.";
                } catch(Exception){if(!closed)caption.Text="Use Copy title to search this site.";}
            };
        }
        bar.Children.Add(caption);
        window.Closed+=(_,_)=>{closed=true;browser.Dispose();};
        window.Loaded+=async (_,_)=>{
            try {
                await browser.EnsureCoreWebView2Async(environment);
                if(closed)return;
                var web=browser.CoreWebView2;
                web.Settings.AreHostObjectsAllowed=false;
                web.Settings.IsWebMessageEnabled=false;
                web.Settings.AreDefaultScriptDialogsEnabled=false;
                web.Settings.AreDefaultContextMenusEnabled=false;
                web.Settings.IsPasswordAutosaveEnabled=false;
                web.Settings.IsGeneralAutofillEnabled=false;
                web.NewWindowRequested+=(_,e)=>e.Handled=true;
                web.DownloadStarting+=(_,e)=>e.Cancel=true;
                web.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
                web.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
                var domain=uri.Host.StartsWith("www.")?uri.Host[4..]:uri.Host;
                web.NavigationStarting+=(_,e)=>{
                    if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out var dest)||dest.Scheme!="https"||
                       !dest.IsDefaultPort||dest.UserInfo.Length!=0||
                       !(dest.Host==domain||dest.Host.EndsWith("."+domain,StringComparison.OrdinalIgnoreCase))){
                        e.Cancel=true;
                        caption.Text="Redirect blocked  ·  "+uri.Host;
                        return;
                    }
                    caption.Text=site.name+"  ·  "+dest.Host;
                };
                web.NavigationCompleted+=(_,e)=>{
                    if(e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled&&(!e.IsSuccess||e.HttpStatusCode>=400))
                        caption.Text="Couldn’t load "+uri.Host+"  ·  Try another site";
                };
                var prior=window.WindowState;
                web.ContainsFullScreenElementChanged+=(_,_)=>{
                    if(web.ContainsFullScreenElement){
                        prior=window.WindowState;
                        bar.Visibility=Visibility.Collapsed;
                        window.WindowState=WindowState.Normal;
                        WindowChrome.SetWindowChrome(window,null);
                        window.WindowStyle=WindowStyle.None;
                        window.WindowState=WindowState.Maximized;
                    } else {
                        window.WindowState=WindowState.Normal;
                        window.WindowStyle=WindowStyle.SingleBorderWindow;
                        WindowChrome.SetWindowChrome(window,chrome);
                        bar.Visibility=Visibility.Visible;
                        window.WindowState=prior;
                    }
                };
                if(test) {
                    web.SetVirtualHostNameToFolderMapping(uri.Host,Path.Combine(AppContext.BaseDirectory,"ui","fixtures"),CoreWebView2HostResourceAccessKind.Deny);
                    web.NavigationCompleted+=(_,e)=>{
                        var siteTest=e.IsSuccess&&!web.Settings.IsWebMessageEnabled&&!web.Settings.AreHostObjectsAllowed;
                        Dispatcher.InvokeAsync(()=>{
                            if(!closed)window.Close();
                            view.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new {siteTest}));
                        });
                    };
                }
                web.Navigate(uri.AbsoluteUri);
            } catch(Exception) {if(!closed)caption.Text="Site viewer unavailable. Return to Sites to retry.";}
        };
        window.ShowDialog();
    }
}

using System.Windows;
using System.IO;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using System.Windows.Media;

class FrameWindow : Window {
    readonly WebView2 view = new();
    const string origin = "https://frame.example/";
    readonly bool test = Environment.GetCommandLineArgs().Contains("--test");
    readonly string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"FrameDesktop");

    [STAThread] static void Main(string[] args) {
        if(args is ["--apply-update",var pid,var handshake]) {
            Installer.Run(pid,handshake);
            return;
        }
        new Application().Run(new FrameWindow());
    }
    FrameWindow() {
        Title="FRAME";
        Icon = System.Windows.Media.Imaging.BitmapFrame.Create(new Uri("pack://application:,,,/Frame.ico"));
        Width=Math.Min(1460,SystemParameters.WorkArea.Width);
        Height=Math.Min(940,SystemParameters.WorkArea.Height);
        MinWidth=840; MinHeight=560;
        WindowStartupLocation=WindowStartupLocation.CenterScreen;
        Background=new SolidColorBrush(Color.FromRgb(10,10,12));
        Content=view;
        view.DefaultBackgroundColor=System.Drawing.Color.FromArgb(10,10,12);
        Loaded+=Start;
        Closed+=(_,_)=>view.Dispose();
    }
    async void Start(object sender, RoutedEventArgs e) {
        try {
            var profilePath=Path.Combine(data,test?"Testing":"Profile");
            var options=new CoreWebView2EnvironmentOptions { AreBrowserExtensionsEnabled=true };
            var env=await CoreWebView2Environment.CreateAsync(null,profilePath,options);
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            // Install before player scripts create Web Audio graphs, including in nested frames.
            var audio = Path.Combine(AppContext.BaseDirectory,"VolumeControl");
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                await File.ReadAllTextAsync(Path.Combine(audio,"page-audio-hook.js")) + "\n" +
                await File.ReadAllTextAsync(Path.Combine(audio,"bridge.js")));
            view.PreviewKeyDown+=(_,e)=>{
                if (System.Windows.Input.Keyboard.Modifiers !=
                    (System.Windows.Input.ModifierKeys.Alt | System.Windows.Input.ModifierKeys.Shift)) return;
                var key=e.Key==System.Windows.Input.Key.System ? e.SystemKey : e.Key;
                if(key is System.Windows.Input.Key.Up or System.Windows.Input.Key.Down or
                   System.Windows.Input.Key.D0 or System.Windows.Input.Key.M or System.Windows.Input.Key.U) {
                    e.Handled=true;
                    _=core.ExecuteScriptAsync($"window.frameVolumeKey?.('{key}')");
                }
            };
            core.SetVirtualHostNameToFolderMapping("frame.example",Path.Combine(AppContext.BaseDirectory,"ui"),CoreWebView2HostResourceAccessKind.Deny);
            var http = new System.Net.Http.HttpClient{Timeout=TimeSpan.FromSeconds(9)};
            Closed+=(_,_)=>http.Dispose();
            core.WebMessageReceived+=async (_,args)=>{
                if(!args.Source.StartsWith(origin+"index.html"))return;
                var msg=args.WebMessageAsJson.Trim('"');
                if(!msg.StartsWith("meta:"))return;
                var route=msg[5..];
                bool servers=route is "servers/movie" or "servers/tv";
                var quality=System.Text.RegularExpressions.Regex.IsMatch(route,@"^info/(movie/tt[0-9]{5,12}|tv/tt[0-9]{5,12}(/[0-9]{1,5}/[0-9]{1,5})?)\.json$");
                if(!servers && !quality && !System.Text.RegularExpressions.Regex.IsMatch(route,@"^(catalog|meta)/(movie|series)/[a-zA-Z0-9%_=.!~'()*-]+(/[a-zA-Z0-9%_=.!~'()*-]+)?\.json$"))return;
                string json;
                try {
                    var url=servers?"https://nxsha.space/api/ItsNitroX/servers?type="+route[8..]:
                        (quality?"https://vidsrc.sh/":"https://v3-cinemeta.strem.io/")+route;
                    json=await http.GetStringAsync(url);
                }catch(System.Net.Http.HttpRequestException ex) when(quality && ex.StatusCode==System.Net.HttpStatusCode.NotFound){json="{\"status_code\":404}";}
                catch(Exception){json="null";}
                if(view.CoreWebView2!=null)
                    core.PostWebMessageAsJson(System.Text.Json.JsonSerializer.Serialize(new {route,json}));
            };
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.AreDefaultScriptDialogsEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.NewWindowRequested+=(_,a)=>a.Handled=true;
            core.DownloadStarting+=(_,a)=>a.Cancel=true;
            core.PermissionRequested+=(_,a)=>a.State=CoreWebView2PermissionState.Deny;
            core.LaunchingExternalUriScheme+=(_,a)=>a.Cancel=true;
            core.NavigationStarting+=(_,a)=>a.Cancel=!a.Uri.StartsWith(origin,StringComparison.Ordinal);
            await Shield.Attach(core,profilePath,origin+"index.html"+(test?"?test":""));
            // Cross-origin iframe load events also fire for HTTP errors. Match
            // failures to the active player instance, never to a nested ad.
            core.FrameCreated+=(_,created)=>{
                var frame=created.Frame;
                var name=frame.Name;
                if(!name.StartsWith("frame-player-",StringComparison.Ordinal))return;
                frame.NavigationCompleted+=(_,navigation)=>{
                    if(navigation.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                    if((!navigation.IsSuccess || navigation.HttpStatusCode>=400) && view.CoreWebView2!=null)
                        core.PostWebMessageAsJson(System.Text.Json.JsonSerializer.Serialize(new {failedPlayer=name}));
                };
            };
            WindowState before=WindowState.Normal;
            core.ContainsFullScreenElementChanged+=(_,_)=>{
                if(core.ContainsFullScreenElement){
                    before=WindowState; WindowState=WindowState.Normal;
                    WindowStyle=WindowStyle.None; WindowState=WindowState.Maximized;
                } else {WindowStyle=WindowStyle.SingleBorderWindow; WindowState=before;}
            };
            core.WebMessageReceived+=(_,a)=>{
                if(a.Source!=origin+"index.html")return;
                var msg=a.WebMessageAsJson.Trim('"');
                if(msg.StartsWith("guide:",StringComparison.Ordinal)){
                    var target=msg[6..];
                    if(target!="schedule" && target!="filler" && !System.Text.RegularExpressions.Regex.IsMatch(target,@"^tt[0-9]+$"))return;
                    var slug=target switch {
                        "tt2560140"=>"attack-titan", "tt0388629"=>"one-piece",
                        "tt0877057"=>"death-note", "tt9335498"=>"demon-slayer-kimetsu-no-yaiba",
                        "tt12343534"=>"jujutsu-kaisen", "tt1355642"=>"fullmetal-alchemist-brotherhood",
                        "tt0988824"=>"naruto-shippuden", _=>""
                    };
                    var address=target=="schedule"?"https://animeschedule.net/":"https://www.animefillerlist.com/shows/"+slug;
                    try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(address){UseShellExecute=true}); }
                    catch(System.ComponentModel.Win32Exception){MessageBox.Show("Could not open your browser.","FRAME");}
                    return;
                }
                if(System.Text.RegularExpressions.Regex.IsMatch(msg,@"^yt:[A-Za-z0-9_-]{11}$"))
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://www.youtube.com/watch?v="+msg[3..]){UseShellExecute=true});
            };
            if(test) {
                // Serve the same local test pixel on a neutral host and an EasyList host.
                foreach(var host in new[]{"control.example","ad.doubleclick.net"})
                    core.SetVirtualHostNameToFolderMapping(host,Path.Combine(AppContext.BaseDirectory,"ui","fixtures"),CoreWebView2HostResourceAccessKind.DenyCors);
                core.WebMessageReceived+=async (_,a)=>{
                    if(a.Source!=origin+"index.html?test")return;
                    var message=a.TryGetWebMessageAsString();
                    if(message.StartsWith("meta:")||message.StartsWith("shield:"))return;
                    File.WriteAllText("result.txt",message);
                    using(var stream=File.Create("frame-test.png"))
                        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
                    Close();
                };
            }
            if(!test) new Updates(this,core,data,origin+"index.html").Attach();
            core.Navigate(origin+"index.html"+(test?"?test":""));
        } catch(Exception ex) {
            if(test) File.WriteAllText("result.txt",ex.ToString());
            else MessageBox.Show(ex.Message,"FRAME startup");
            Close();
        }
    }
}






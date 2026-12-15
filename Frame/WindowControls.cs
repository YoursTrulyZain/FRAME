using System.Windows;
using System.Runtime.InteropServices;
using System.Windows.Shell;
using Microsoft.Web.WebView2.Core;

partial class FrameWindow {
    [DllImport("user32.dll")]
    static extern int GetSystemMetricsForDpi(int index, uint dpi);

    readonly WindowChrome frame = new() {
        CaptionHeight = 0, CornerRadius = new CornerRadius(0),
        ResizeBorderThickness = new Thickness(6), GlassFrameThickness = new Thickness(0),
        UseAeroCaptionButtons = false
    };

    void ConfigureFrame() {
        WindowChrome.SetWindowChrome(this, frame);
        // WebView2 owns a child HWND. Leave the outer sizing strip to WPF.
        void UpdateBorder() {
            if(WindowState!=WindowState.Maximized) {
                view.Margin=frame.ResizeBorderThickness;
                return;
            }
            // A maximized resizable HWND extends beyond the monitor work area.
            // Video fullscreen uses a genuinely borderless HWND instead.
            if(WindowStyle==WindowStyle.None){view.Margin=new Thickness(0);return;}
            var dpi=(uint)Math.Round(System.Windows.Media.VisualTreeHelper.GetDpi(this).PixelsPerInchX);
            const int sizeFrame=32,paddedBorder=92;
            var inset=GetSystemMetricsForDpi(sizeFrame,dpi)+GetSystemMetricsForDpi(paddedBorder,dpi);
            view.Margin=new Thickness(inset*96.0/dpi);
        }
        StateChanged += (_,_)=>UpdateBorder();
        DpiChanged += (_,_)=>UpdateBorder();
        UpdateBorder();
    }

    void ConnectFrame(CoreWebView2 core) {
        core.Settings.IsNonClientRegionSupportEnabled = true; // CSS app-region: drag
        var before = WindowState.Normal;
        void SyncButtons() {
            if(view.CoreWebView2 != null)
                core.PostWebMessageAsJson(System.Text.Json.JsonSerializer.Serialize(new {
                    maximized = WindowState == WindowState.Maximized
                }));
        }
        core.NavigationCompleted += (_,_)=>SyncButtons();
        StateChanged += (_,_)=>SyncButtons();
        core.WebMessageReceived += (_,args)=>{
            if(args.Source != origin+"index.html"+(test?"?test":"") || core.ContainsFullScreenElement)return;
            switch(args.WebMessageAsJson) {
                case "\"window:minimize\"": SystemCommands.MinimizeWindow(this); break;
                case "\"window:maximize\"":
                    if(WindowState==WindowState.Maximized)SystemCommands.RestoreWindow(this);
                    else SystemCommands.MaximizeWindow(this);
                    break;
                case "\"window:close\"": SystemCommands.CloseWindow(this); break;
            }
        };
        core.ContainsFullScreenElementChanged += (_,_)=>{
            if(core.ContainsFullScreenElement){
                before=WindowState;
                WindowState=WindowState.Normal;
                WindowChrome.SetWindowChrome(this,null);
                WindowStyle=WindowStyle.None;
                WindowState=WindowState.Maximized;
            } else {
                WindowState=WindowState.Normal;
                WindowStyle=WindowStyle.SingleBorderWindow;
                WindowChrome.SetWindowChrome(this,frame);
                WindowState=before;
            }
        };
    }
}

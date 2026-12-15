using System.IO;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;

sealed class Updates(Window owner,CoreWebView2 core,string data,string document) {
    readonly string key=Path.Combine(data,"updates.dpapi");
    readonly string cache=Path.Combine(data,"UpdateCache");
    readonly HttpClient client=new(new HttpClientHandler { UseCookies=false });
    readonly DispatcherTimer timer=new(){Interval=TimeSpan.FromHours(6)};
    readonly CancellationTokenSource lifetime=new();
    bool busy;
    Release? latest;
    string? stage;
    string state="setup",message="";
    int percent;

    void Publish() {
        if(lifetime.IsCancellationRequested)return;
        var update=new {state,message,percent,current=Releases.Current.ToString(),
            latest=latest?.Version.ToString(),connected=File.Exists(key),busy};
        core.PostWebMessageAsJson(System.Text.Json.JsonSerializer.Serialize(new {update}));
    }

    public void Attach() {
        core.WebMessageReceived+=async (_,args)=>{
            if(args.Source!=document)return;
            var cmd=args.WebMessageAsJson.Trim('"');
            if(cmd=="update:init"){
                Publish();
                if(!timer.IsEnabled){
                    timer.Start();
                    if(File.Exists(key))await Act("check");
                }
            } else if(cmd is "update:check" or "update:connect" or "update:forget" or "update:download" or "update:install")
                await Act(cmd[7..]);
        };
        timer.Tick+=async (_,_)=>{if(File.Exists(key)&&stage==null)await Act("check");};
        owner.Closed+=(_,_)=>{
            timer.Stop();
            lifetime.Cancel();
            client.Dispose();
        };
        _=Task.Run(()=>{
            try {
                if(!Directory.Exists(cache))return;
                foreach(var dir in new DirectoryInfo(cache).EnumerateDirectories())
                    if(Guid.TryParseExact(dir.Name,"N",out _) && !dir.Attributes.HasFlag(FileAttributes.ReparsePoint)
                       && dir.LastWriteTimeUtc<DateTime.UtcNow.AddHours(-12))dir.Delete(true);
            } catch(IOException){} catch(UnauthorizedAccessException){}
        });
    }

    string ReadToken()=>Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(key),null,DataProtectionScope.CurrentUser));

    async Task Act(string action) {
        if(busy)return;
        busy=true;
        try {
            message="";
            if(action=="forget"){
                File.Delete(key);
                latest=null;stage=null;state="setup";
                return;
            }
            if(action=="install" && stage!=null){
                if(MessageBox.Show(owner,"Close FRAME, install v"+latest!.Version+" and reopen?","FRAME update",
                    MessageBoxButton.OKCancel,MessageBoxImage.Question)!=MessageBoxResult.OK)return;
                state="installing";Publish();
                using(var probe=new FileStream(Path.Combine(AppContext.BaseDirectory,Path.GetRandomFileName()),
                    FileMode.CreateNew,FileAccess.Write,FileShare.None,1,FileOptions.DeleteOnClose)){}
                await Installer.HandOff(stage);
                owner.Close();
                return;
            }
            using var timeout=CancellationTokenSource.CreateLinkedTokenSource(lifetime.Token);
            if(action=="download" && latest!=null && latest.Version>Releases.Current && stage==null) {
                state="downloading";percent=0;Publish();
                timeout.CancelAfter(TimeSpan.FromMinutes(10));
                var dir=Path.Combine(cache,Guid.NewGuid().ToString("N"));
                var progress=new Progress<int>(n=>{if(state=="downloading"){percent=n;Publish();}});
                await Releases.Prepare(client,ReadToken(),latest,dir,progress,timeout.Token);
                stage=dir;state="ready";
            } else if(action is "check" or "connect") {
                var token=action=="connect"?Prompt():ReadToken();
                if(token==null)return;
                latest=null;stage=null;state="checking";Publish();
                timeout.CancelAfter(TimeSpan.FromSeconds(25));
                var release=await Releases.Latest(client,token,timeout.Token);
                if(action=="connect"){
                    Directory.CreateDirectory(data);
                    File.WriteAllBytes(key,ProtectedData.Protect(Encoding.UTF8.GetBytes(token),null,DataProtectionScope.CurrentUser));
                }
                latest=release;
                state=release.Version>Releases.Current?"available":"current";
            }
        } catch(Exception error) {
            state="error";
            message=error switch {
                HttpRequestException {StatusCode:HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden or HttpStatusCode.NotFound}
                    =>"GitHub denied access. Check the token’s expiry and read access to YoursTrulyZain/FRAME.",
                HttpRequestException or OperationCanceledException=>"Couldn’t reach GitHub. Check your connection and try again.",
                CryptographicException=>"Reconnect GitHub for this Windows account.",
                UnauthorizedAccessException=>"Move FRAME to a writable folder and try again.",
                IOException when action=="install"=>"Couldn’t start installation. Check folder permissions and try again.",
                InvalidDataException or System.Text.Json.JsonException or BadImageFormatException=>"The release failed verification. Nothing was installed.",
                _=>"Couldn’t complete the update. Try again later."
            };
            stage=null;latest=null;
        } finally {busy=false;Publish();}
    }

    string? Prompt() {
        var body=new StackPanel{Margin=new Thickness(24)};
        var dialog=new Window{Owner=owner,Title="FRAME  ·  Connect GitHub",Width=465,SizeToContent=SizeToContent.Height,
            ResizeMode=ResizeMode.NoResize,WindowStartupLocation=WindowStartupLocation.CenterOwner,
            Background=new SolidColorBrush(Color.FromRgb(22,21,26)),Foreground=Brushes.White,Content=body};
        var pink=new SolidColorBrush(Color.FromRgb(255,80,157));
        body.Children.Add(new TextBlock{Text="Private release access",FontSize=20,FontWeight=FontWeights.SemiBold});
        body.Children.Add(new TextBlock{Text="Create a fine-grained GitHub token. Select only YoursTrulyZain/FRAME and give Contents read-only access. Paste the token below. Windows encrypts it for this user.",
            TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,12,0,12),FontSize=14});
        var link=new Button{Content="Create token on GitHub ↗",HorizontalAlignment=HorizontalAlignment.Left,
            Foreground=pink,Background=Brushes.Transparent,BorderThickness=new Thickness(0),Padding=new Thickness(0,5,0,5)};
        link.Click+=(_,_)=>{
            try {System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(
                "https://github.com/settings/personal-access-tokens/new?name=FRAME%20updates&contents=read"){UseShellExecute=true});}
            catch(System.ComponentModel.Win32Exception){MessageBox.Show(dialog,"Open GitHub → Settings → Developer settings → Fine-grained tokens.");}
        };
        body.Children.Add(link);
        var input=new PasswordBox{Padding=new Thickness(10),Margin=new Thickness(0,12,0,15),MaxLength=512,FontSize=15};
        System.Windows.Automation.AutomationProperties.SetName(input,"GitHub fine-grained token");
        body.Children.Add(input);
        var ok=new Button{Content="Connect",IsDefault=true,Background=pink,BorderThickness=new Thickness(0),
            Padding=new Thickness(18,9,18,9),HorizontalAlignment=HorizontalAlignment.Right,IsEnabled=false};
        input.PasswordChanged+=(_,_)=>{using var value=input.SecurePassword;ok.IsEnabled=value.Length>0;};
        ok.Click+=(_,_)=>dialog.DialogResult=true;
        body.Children.Add(ok);
        dialog.Loaded+=(_,_)=>input.Focus();
        return dialog.ShowDialog()==true?input.Password.Trim():null;
    }
}

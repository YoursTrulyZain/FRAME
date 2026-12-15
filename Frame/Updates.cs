using System.IO;
using System.Net;
using System.Net.Http;
using System.Windows;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;

sealed class Updates(Window owner,CoreWebView2 core,string data,string document) {
    readonly string cache=Path.Combine(data,"UpdateCache");
    readonly HttpClient client=new(new HttpClientHandler { UseCookies=false });
    readonly DispatcherTimer timer=new(){Interval=TimeSpan.FromHours(6)};
    readonly CancellationTokenSource lifetime=new();
    bool busy;
    Release? latest;
    string? stage;
    string state="checking",message="";
    int percent;

    void Publish() {
        if(lifetime.IsCancellationRequested)return;
        var update=new {state,message,percent,current=Releases.Current.ToString(),
            latest=latest?.Version.ToString(),changes=latest?.Changes,busy};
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
                    await Act("check");
                }
            } else if(cmd is "update:check" or "update:download" or "update:install")
                await Act(cmd[7..]);
        };
        timer.Tick+=async (_,_)=>{if(stage==null)await Act("check");};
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


    async Task Act(string action) {
        if(busy)return;
        busy=true;
        try {
            message="";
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
                await Releases.Prepare(client,latest,dir,progress,timeout.Token);
                stage=dir;state="ready";
            } else if(action=="check") {
                latest=null;stage=null;state="checking";Publish();
                timeout.CancelAfter(TimeSpan.FromSeconds(25));
                var release=await Releases.Latest(client,timeout.Token);
                latest=release;
                state=release.Version>Releases.Current?"available":"current";
            }
        } catch(Exception error) {
            state="error";
            message=error switch {
                HttpRequestException {StatusCode:HttpStatusCode.Forbidden or HttpStatusCode.TooManyRequests}
                    =>"GitHub limited update requests. Try again later.",
                HttpRequestException {StatusCode:HttpStatusCode.NotFound}
                    =>"The release is unavailable. Check again later.",
                HttpRequestException or OperationCanceledException=>"Couldn’t reach GitHub. Check your connection and try again.",
                UnauthorizedAccessException=>"Move FRAME to a writable folder and try again.",
                IOException when action=="install"=>"Couldn’t start installation. Check folder permissions and try again.",
                InvalidDataException or System.Text.Json.JsonException or BadImageFormatException=>"The release failed verification. Nothing was installed.",
                _=>"Couldn’t complete the update. Try again later."
            };
            stage=null;latest=null;
        } finally {busy=false;Publish();}
    }
}

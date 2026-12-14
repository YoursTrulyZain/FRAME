using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using System.Windows.Media;
using System.Windows.Threading;
using System.IO;
using System.Net.Http;

class Probe {
 [STAThread]
 static void Main() {
    var appBuilder = WebApplication.CreateBuilder();
    appBuilder.Logging.ClearProviders();
    var server = appBuilder.Build();
    var file = Path.GetFullPath("flower.mp4");
    server.MapGet("/down", () => Results.StatusCode(503));
    server.MapGet("/video.mp4", () => Results.File(file, "video/mp4", enableRangeProcessing:true));
    server.Urls.Add("http://127.0.0.1:0");
    server.StartAsync().GetAwaiter().GetResult();
    var root = server.Urls.Single();
    var dispatcher = Dispatcher.CurrentDispatcher;
    dispatcher.InvokeAsync(async () => {
        try {
            var saved = await Play(new Uri(file),0);
            File.WriteAllText("sample-S02E04.txt",saved.ToString());
            using var client = new HttpClient {Timeout=TimeSpan.FromSeconds(3)};
            foreach(var path in new[]{"/down","/video.mp4"}) {
                using var request = new HttpRequestMessage(HttpMethod.Get,root+path);
                request.Headers.Range = new(0,1023);
                using var response = await client.SendAsync(request);
                Console.WriteLine($"{path} HTTP {(int)response.StatusCode}");
                if(!response.IsSuccessStatusCode) continue;
                await Play(new Uri(root+path),int.Parse(File.ReadAllText("sample-S02E04.txt")));
                Console.WriteLine("PASS");
                return;
            }
            throw new Exception("All candidates unavailable");
        } catch(Exception ex) {Console.WriteLine(ex); Environment.ExitCode=1;}
        finally {dispatcher.InvokeShutdown();}
    });
    Dispatcher.Run();
    server.StopAsync().GetAwaiter().GetResult();
 }
 static async Task<int> Play(Uri uri, int start) {
    var player = new MediaPlayer { IsMuted=true };
    var opened = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    player.MediaOpened += (_,_)=>opened.TrySetResult();
    player.MediaFailed += (_,e)=>opened.TrySetException(e.ErrorException);
    try {
        player.Open(uri);
        await opened.Task.WaitAsync(TimeSpan.FromSeconds(8));
        Console.WriteLine($"{uri.Scheme} {player.NaturalVideoWidth}x{player.NaturalVideoHeight} seek {start}ms");
        if(player.NaturalVideoWidth==0) throw new Exception("No video");
        player.Position=TimeSpan.FromMilliseconds(start);
        player.Play();
        await Task.Delay(1100);
        player.Pause();
        int end=(int)player.Position.TotalMilliseconds;
        Console.WriteLine($"Paused at {end}ms");
        if(Math.Abs(end-start-1100)>500) throw new Exception("Position outside tolerance");
        return end;
    } finally {player.Close();}
 }
}

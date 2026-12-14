using Microsoft.Web.WebView2.Core;
using System.IO;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;

internal static class Shield {
    // Official Edge package from uBlockOrigin/uBOL-home, release 2026.1214.1444.
    const string Digest = "F7A048E07853A3E6604454F90AC7A2C9D81F6141A17795C46B9DF02581A0BD02";

    static void InstallFiles(string folder) {
        if(File.Exists(Path.Combine(folder,"manifest.json"))) return;
        using var archive=File.OpenRead(Path.Combine(AppContext.BaseDirectory,"uBOL.zip"));
        if(Convert.ToHexString(SHA256.HashData(archive))!=Digest)
            throw new InvalidDataException("uBO Lite package checksum failed.");
        archive.Position=0;
        var temp=folder+"-"+Guid.NewGuid().ToString("N");
        ZipFile.ExtractToDirectory(archive,temp);
        Directory.Move(temp,folder);
    }

    public static async Task Attach(CoreWebView2 core,string profilePath,string document) {
        CoreWebView2BrowserExtension? blocker=null;
        var profile=core.Profile;
        var folder=Path.Combine(profilePath,"FRAME-uBOL-2026.1214.1444");
        var marker=Path.Combine(profilePath,"FRAME-shield-id");
        try {
            await Task.Run(()=>InstallFiles(folder));
            var id=File.Exists(marker)?await File.ReadAllTextAsync(marker):"";
            var installed=await profile.GetBrowserExtensionsAsync();
            var previous=installed.FirstOrDefault(item=>item.Id==id);
            if(previous!=null && File.Exists(Path.Combine(folder,"registered"))) {
                blocker=previous;
            } else {
                var enabled=previous?.IsEnabled??true;
                if(previous!=null)await previous.RemoveAsync();
                blocker=await profile.AddBrowserExtensionAsync(folder);
                if(!enabled)await blocker.EnableAsync(false);
                await File.WriteAllTextAsync(marker,blocker.Id);
                await File.WriteAllTextAsync(Path.Combine(folder,"registered"),"");
            }
        } catch(Exception error) {
            System.Diagnostics.Trace.WriteLine(error);
        }
        var gate=new SemaphoreSlim(1,1);
        core.WebMessageReceived+=async (_,args)=>{
            if(args.Source!=document)return;
            var msg=args.WebMessageAsJson.Trim('"');
            if(msg is not ("shield:get" or "shield:on" or "shield:off"))return;
            await gate.WaitAsync();
            try {
                if(blocker!=null && msg!="shield:get")
                    await blocker.EnableAsync(msg=="shield:on");
            } catch(Exception error) {
                System.Diagnostics.Trace.WriteLine(error);
            } finally { gate.Release(); }
            try {
                var shield=new {name="uBlock Origin Lite",available=blocker!=null,enabled=blocker?.IsEnabled??false};
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new {shield}));
            } catch(InvalidOperationException) { /* Window closed during the change. */ }
        };
    }
}

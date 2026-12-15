using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;

var root=Directory.CreateTempSubdirectory("frame-tests-").FullName;
string PathFor(string name)=>Path.Combine(root,name);
static void Assert(bool ok,string label) {
    if(!ok)throw new Exception(label);
    Console.WriteLine("PASS "+label);
}
try {
    if(args is ["--live"]) {
        using var anonymous=new HttpClient(new HttpClientHandler { UseCookies=false });
        var published=await Releases.Latest(anonymous,default);
        Console.WriteLine($"Public release v{published.Version}");
        Console.WriteLine(string.Join(Environment.NewLine,published.Changes));
        await Releases.Prepare(anonymous,published,PathFor("public"),new Progress<int>(),default);
        Assert(File.Exists(PathFor("public/FRAME/Frame.exe")),"anonymous download and package verification");
        return;
    }
    var zip=File.ReadAllBytes(args.Single());
    var hash=Convert.ToHexString(SHA256.HashData(zip));
    using var package=new MemoryStream(zip);
    using var archive=new ZipArchive(package,ZipArchiveMode.Read);
    archive.GetEntry("FRAME/Frame.dll")!.ExtractToFile(PathFor("version.dll"));
    var ver=System.Reflection.AssemblyName.GetAssemblyName(PathFor("version.dll")).Version!.ToString(3);
    var meta=System.Text.Json.JsonSerializer.Serialize(new {
        tag_name="v"+ver,draft=false,prerelease=false,
        body="## What's new\r\n\r\n- Better playback\r\n- Fixed **volume**\r\n\r\n## Installation\r\nDownload the ZIP",
        assets=new[]{new {id=123,name="FRAME-Windows-x64.zip",size=zip.Length,state="uploaded",digest="sha256:"+hash}}
    });
    using var client=new HttpClient(new Fixture(meta,zip));
    var release=await Releases.Latest(client,default);
    Assert(release.Version>Releases.Current,"new version discovered");
    Assert(release.Changes.SequenceEqual(new[]{"Better playback","Fixed volume"}),"release notes without installation text");
    Assert(Releases.ReadChanges(null).Length==0 && Releases.ReadChanges("Download **FRAME-Windows-x64.zip** under Assets").Length==0,"missing and legacy notes");
    Assert(Releases.ReadChanges("Faster startup").Single()=="Faster startup","plain-text release notes");
    var progress=new Progress<int>();
    await Releases.Prepare(client,release,PathFor("stage"),progress,default);
    Assert(File.Exists(PathFor("stage/FRAME/Frame.exe")),"verified portable package");
    async Task Reject(Release bad,string name) {
        try {
            await Releases.Prepare(client,bad,PathFor(name),progress,default);
            throw new Exception("Accepted "+name);
        } catch(InvalidDataException){Console.WriteLine("PASS rejected "+name);}
    }
    await Reject(release with { Hash=new string('0',64) },"corruption");
    await Reject(release with { Version=new Version(99,0,0) },"tag-mismatch");
    var target=Directory.CreateDirectory(PathFor("target")).FullName;
    var source=Directory.CreateDirectory(PathFor("new")).FullName;
    File.WriteAllText(PathFor("target/old"),"original");
    File.WriteAllText(PathFor("target/personal"),"keep");
    File.WriteAllText(PathFor("new/old"),"updated");
    File.WriteAllText(PathFor("new/added"),"new");
    try {Installer.Replace(source,target,()=>throw new InvalidOperationException("mock restart failed"));}
    catch(InvalidOperationException){}
    Assert(File.ReadAllText(PathFor("target/old"))=="original"&&!File.Exists(PathFor("target/added")),"failed restart rolled back");
    Installer.Replace(source,target,()=>{});
    Assert(File.ReadAllText(PathFor("target/old"))=="updated"&&File.ReadAllText(PathFor("target/personal"))=="keep","update preserves other files");
} finally {Directory.Delete(root,true);}

sealed class Fixture(string metadata,byte[] zip):HttpMessageHandler {
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token) {
        if(request.Headers.Authorization!=null || request.RequestUri?.Host!="api.github.com")throw new Exception("unexpected request");
        HttpContent content=request.RequestUri.AbsolutePath switch {
            "/repos/YoursTrulyZain/FRAME/releases/latest"=>new StringContent(metadata),
            "/repos/YoursTrulyZain/FRAME/releases/assets/123"=>new ByteArrayContent(zip),
            _=>throw new Exception("unexpected endpoint")
        };
        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=content});
    }
}

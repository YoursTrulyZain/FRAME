using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;

record Release(Version Version,long AssetId,long Bytes,string Hash,string[] Changes);

static class Releases {
    const string Api="https://api.github.com/repos/YoursTrulyZain/FRAME/releases/";
    const string Asset="FRAME-Windows-x64.zip";
    public static readonly Version Current=Version.Parse(typeof(Releases).Assembly.GetName().Version!.ToString(3));

    static HttpRequestMessage Request(string path,bool binary=false) {
        var message=new HttpRequestMessage(HttpMethod.Get,Api+path);
        message.Headers.UserAgent.ParseAdd($"FRAME/{Current}");
        message.Headers.Accept.ParseAdd(binary?"application/octet-stream":"application/vnd.github+json");
        return message;
    }

    internal static string[] ReadChanges(string? body) {
        if(string.IsNullOrWhiteSpace(body))return [];
        var lines=body.Replace("\r","").Split('\n',StringSplitOptions.TrimEntries);
        var heading=Array.FindIndex(lines,line=>line.TrimStart('#',' ').Replace('’','\'')
            .Equals("What's new",StringComparison.OrdinalIgnoreCase));
        var changes=new List<string>();
        foreach(var line in lines.Skip(heading+1)){
            if(line.Length==0)continue;
            if(line.StartsWith("## ") && heading>=0 || line.StartsWith("## Installation") ||
               line.StartsWith("Download **FRAME-Windows-x64.zip**") ||
               line.StartsWith("Built from ") || line=="SHA-256")break;
            var text=line.StartsWith("- ")||line.StartsWith("* ")?line[2..]:line.TrimStart('#',' ');
            text=text.Replace("**","").Replace("`","").Trim();
            if(text.Length>0)changes.Add(text);
        }
        return changes.ToArray();
    }

    public static async Task<Release> Latest(HttpClient client,CancellationToken ct) {
        using var req=Request("latest");
        using var response=await client.SendAsync(req,ct);
        response.EnsureSuccessStatusCode();
        using var doc=JsonDocument.Parse(await response.Content.ReadAsStreamAsync(ct));
        var root=doc.RootElement;
        var tag=root.GetProperty("tag_name").GetString();
        if(root.GetProperty("draft").GetBoolean() || root.GetProperty("prerelease").GetBoolean() ||
           tag==null || !tag.StartsWith('v') || !Version.TryParse(tag[1..],out var version) ||
           version.Build<0 || version.Revision>=0)throw new InvalidDataException();
        foreach(var asset in root.GetProperty("assets").EnumerateArray()){
            if(asset.GetProperty("name").GetString()!=Asset || asset.GetProperty("state").GetString()!="uploaded")continue;
            var digest=asset.GetProperty("digest").GetString();
            var bytes=asset.GetProperty("size").GetInt64();
            if(bytes is <=0 or >536870912 || digest?.Length!=71 || !digest.StartsWith("sha256:") ||
               !digest[7..].All(Uri.IsHexDigit))throw new InvalidDataException();
            var notes=root.TryGetProperty("body",out var body)&&body.ValueKind==JsonValueKind.String
                ?ReadChanges(body.GetString()):[];
            return new(version,asset.GetProperty("id").GetInt64(),bytes,digest[7..],notes);
        }
        throw new InvalidDataException();
    }

    public static async Task Prepare(HttpClient client,Release release,string stage,
                                    IProgress<int> progress,CancellationToken ct) {
        Directory.CreateDirectory(stage);
        var path=Path.Combine(stage,"package.zip");
        using(var req=Request($"assets/{release.AssetId}",true))
        using(var response=await client.SendAsync(req,HttpCompletionOption.ResponseHeadersRead,ct)) {
            response.EnsureSuccessStatusCode();
            await using var stream=await response.Content.ReadAsStreamAsync(ct);
            await using var file=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None,81920,true);
            using var hash=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            var buffer=new byte[81920];
            long total=0;
            int n,last=-1;
            while((n=await stream.ReadAsync(buffer,ct))>0){
                total+=n;
                if(total>release.Bytes)throw new InvalidDataException();
                hash.AppendData(buffer,0,n);
                await file.WriteAsync(buffer.AsMemory(0,n),ct);
                int pct=(int)(total*100/release.Bytes);
                if(last!=pct)progress.Report(last=pct);
            }
            if(total!=release.Bytes || !Convert.ToHexString(hash.GetHashAndReset()).Equals(release.Hash,StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Package checksum mismatch");
        }
        await Task.Run(()=>{
            using var zip=ZipFile.OpenRead(path);
            if(zip.Entries.Count>5000 || zip.Entries.Sum(e=>e.Length)>1073741824)throw new InvalidDataException();
            foreach(var item in zip.Entries) {
                var name=item.FullName;
                if(!name.StartsWith("FRAME/",StringComparison.Ordinal) || name.Contains('\\') ||
                   name.Contains(':') || name.Split('/').Any(part=>part is ".." or "."))
                    throw new InvalidDataException();
            }
            zip.ExtractToDirectory(stage);
            var app=Path.Combine(stage,"FRAME");
            foreach(var file in new[]{"Frame.exe","Frame.dll","coreclr.dll","ui/index.html","ui/updates.js"})
                if(!File.Exists(Path.Combine(app,file)))throw new InvalidDataException();
            var version=System.Reflection.AssemblyName.GetAssemblyName(Path.Combine(app,"Frame.dll")).Version;
            if(version?.ToString(3)!=release.Version.ToString())throw new InvalidDataException();
        },ct);
        File.Delete(path);
    }
}

using System.Diagnostics;
using System.IO;
using System.Windows;

static class Installer {
    static Process Launch(string folder,params string[] args) {
        var start=new ProcessStartInfo(Path.Combine(folder,"Frame.exe")) {
            WorkingDirectory=folder,UseShellExecute=false
        };
        foreach(var arg in args)start.ArgumentList.Add(arg);
        return Process.Start(start)??throw new IOException();
    }

    public static async Task HandOff(string stage) {
        var name=Guid.NewGuid().ToString("N");
        using var ready=new EventWaitHandle(false,EventResetMode.ManualReset,name);
        using var helper=Launch(Path.Combine(stage,"FRAME"),"--apply-update",Environment.ProcessId.ToString(),name);
        if(!await Task.Run(()=>ready.WaitOne(15000)))throw new IOException("Installer did not start.");
    }

    public static void Run(string pid,string handshake) {
        try {
            if(!Guid.TryParseExact(handshake,"N",out _)||!int.TryParse(pid,out var id))return;
            using var parent=Process.GetProcessById(id);
            var target=parent.MainModule!.FileName;
            if(!Path.GetFileName(target).Equals("Frame.exe",StringComparison.OrdinalIgnoreCase) ||
               target.Equals(Environment.ProcessPath,StringComparison.OrdinalIgnoreCase))return;
            var folder=Path.GetDirectoryName(target)!;
            using var ready=EventWaitHandle.OpenExisting(handshake);
            ready.Set();
            if(!parent.WaitForExit(30000))return;
            Replace(AppContext.BaseDirectory,folder,()=> {
                using var app=Launch(folder);
                if(app.WaitForExit(1800))throw new IOException("Startup failed.");
            });
        } catch(Exception e) {
            MessageBox.Show("FRAME could not finish updating. Close other copies of FRAME and try again.\n\n"+e.Message,"FRAME update");
        }
    }

    // Move only files supplied by the package. Never swap or delete the user's containing folder.
    internal static void Replace(string source,string target,Action restart) {
        var backup=Path.Combine(target,".frame-backup-"+Guid.NewGuid().ToString("N"));
        var changes=new Stack<(string path,string? original)>();
        try {
            foreach(var file in Directory.EnumerateFiles(source,"*",SearchOption.AllDirectories)){
                var relative=Path.GetRelativePath(source,file);
                var path=Path.Combine(target,relative);
                var dir=Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                for(var d=dir;d!=null&&!d.FullName.Equals(target,StringComparison.OrdinalIgnoreCase);d=d.Parent)
                    if(d.Attributes.HasFlag(FileAttributes.ReparsePoint))throw new IOException("Unexpected folder link.");
                string? original=null;
                if(File.Exists(path)){
                    original=Path.Combine(backup,relative);
                    Directory.CreateDirectory(Path.GetDirectoryName(original)!);
                    File.Move(path,original);
                }
                changes.Push((path,original));
                File.Copy(file,path);
            }
            restart();
        } catch(Exception failure) {
            var failed=false;
            foreach(var (path,original) in changes){
                try {
                    if(original==null)File.Delete(path);
                    else File.Move(original,path,true);
                } catch { failed=true; }
            }
            if(failed)throw new IOException($"Restore the remaining original files from {backup}",failure);
            throw;
        }
        try { if(Directory.Exists(backup)) Directory.Delete(backup,true); }
        catch(IOException) { /* A locked backup can be removed after closing FRAME. */ }
        catch(UnauthorizedAccessException) {}
    }
}

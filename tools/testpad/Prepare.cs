using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

// .NET Framework 4.5+, built on Windows. The verified ZIP is an embedded resource
// so Explorer can run this single file even from a compressed folder.
static class Prepare {
    static string Extract(string parent) {
        string folder = Path.Combine(parent, "TestPad Pocket-" + Guid.NewGuid().ToString("N").Substring(0, 12));
        if (Directory.Exists(folder)) throw new IOException();
        Directory.CreateDirectory(folder);
        using (Stream data = Assembly.GetExecutingAssembly().GetManifestResourceStream("TestPad.zip"))
        using (var archive = new ZipArchive(data, ZipArchiveMode.Read)) {
            // The build checks the exact list and bytes. Never replace existing files.
            foreach (var file in archive.Entries) {
                if (file.FullName == "manifest.json") continue;
                if (!file.FullName.StartsWith("extension/", StringComparison.Ordinal) ||
                    file.FullName.Substring(10) != Path.GetFileName(file.FullName))
                    throw new InvalidDataException();
                Directory.CreateDirectory(Path.Combine(folder, "extension"));
                file.ExtractToFile(Path.Combine(folder, file.FullName));
            }
            archive.GetEntry("manifest.json").ExtractToFile(Path.Combine(folder, "manifest.json"));
        }
        return folder;
    }

    [STAThread]
    static int Main(string[] args) {
        bool test = args.Length == 1 && args[0] == "--test";
        try {
            string parent = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (String.IsNullOrEmpty(parent)) throw new IOException();
            string folder = Extract(parent);
            if (test) return 0;
            string explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
            try {
                Process.Start(new ProcessStartInfo(explorer, "/select,\"" + folder + "\"") { UseShellExecute = false });
            } catch {
                MessageBox.Show("Папка готова. Откройте её вручную в Проводнике.\n" + folder, "TestPad Pocket");
            }
            return 0;
        } catch {
            if (!test) MessageBox.Show("Не удалось подготовить папку. Используйте обычный ZIP на ayeepat.com/a.", "TestPad Pocket");
            return 1;
        }
    }
}

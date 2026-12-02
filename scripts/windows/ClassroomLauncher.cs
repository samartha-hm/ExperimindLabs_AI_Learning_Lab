using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyProduct("Experimind AI Learning Lab")]
sealed class ClassroomLauncher : Form {
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    readonly Label status = new Label { AutoSize = true, Text = "Starting the classroom…" };
    readonly Button manage = new Button { AutoSize = true, Text = "Change admin USB password…", Enabled = false };
    readonly Button action = new Button { AutoSize = true, Enabled = false, Text = "Open classroom" };
    Process server;
    readonly Button upgrade = new Button { AutoSize = true, Visible = false, Text = "Apply lifetime activation…" };
    Uri address;
    bool locked;
    string Home { get { return Path.Combine(root, "Activated"); } }
    string License { get { return Path.Combine(Home, "license.lic"); } }

    ClassroomLauncher() {
        Text = "Experimind AI Learning Lab";
        ClientSize = new Size(540, 245);
        AutoScaleMode = AutoScaleMode.Dpi;
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 10);
        var panel = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown,
            WrapContents = false, Padding = new Padding(18), AutoScroll = true };
        panel.Controls.Add(new Label { AutoSize = true, Text = "Experimind AI Learning Lab", Font = new Font(Font.FontFamily, 18) });
        panel.Controls.Add(status); panel.Controls.Add(action); panel.Controls.Add(manage); Controls.Add(panel);
        panel.Controls.Add(upgrade);
        upgrade.Click += async delegate { if (await UseUsb(false)) await StartClassroom(); };
        Shown += async delegate { await StartClassroom(); };
        action.Click += async delegate {
            if (!locked) { Browse(); return; }
            if (await UseUsb(false)) await StartClassroom();
        };
        manage.Click += async delegate { if (await UseUsb(true)) MessageBox.Show(this, "Password updated on this admin USB.", Text); };
        FormClosed += delegate { StopServer(); };
    }
    async Task<bool> UseUsb(bool change) {
        using (var picker = new OpenFileDialog { Title = "Choose the credential on your private admin USB",
                Filter = "Experimind admin USB (*.labkey)|*.labkey" })
        using (var form = new Form { Text = change ? "Change admin USB password" : "Activate this PC",
                StartPosition = FormStartPosition.CenterParent, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink }) {
            if (picker.ShowDialog(this) != DialogResult.OK) return false;
            var panel = new FlowLayoutPanel { AutoSize = true, FlowDirection = FlowDirection.TopDown, Padding = new Padding(16), WrapContents = false };
            form.Controls.Add(panel);
            var current = Secret(panel, "Current admin USB password");
            var next = change ? Secret(panel, "New password (at least 12 characters)") : null;
            var confirm = change ? Secret(panel, "Confirm new password") : null;
            var ok = new Button { AutoSize = true, Text = change ? "Save password" : "Activate this PC", DialogResult = DialogResult.OK };
            panel.Controls.Add(ok); form.AcceptButton = ok;
            if (form.ShowDialog(this) != DialogResult.OK) return false;
            if (change && (next.Text != confirm.Text || next.Text.Length < 12 || System.Text.Encoding.UTF8.GetByteCount(next.Text) > 256)) {
                MessageBox.Show(this, "Enter matching passwords of at least 12 characters (up to 256 UTF-8 bytes).", Text); return false;
            }
            upgrade.Enabled = action.Enabled = manage.Enabled = false;
            try {
                var start = Command(change ? "--usb password" : "--usb activate");
                start.EnvironmentVariables["LAB_USB_CREDENTIAL"] = picker.FileName;
                start.EnvironmentVariables["LAB_HOME"] = Home;
                start.RedirectStandardInput = true;
                var json = new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(
                    new { password = current.Text, replacement = change ? next.Text : null });
                using (var process = Process.Start(start)) {
                    byte[] input = System.Text.Encoding.UTF8.GetBytes(json);
                    using (var stream = process.StandardInput.BaseStream) { stream.Write(input, 0, input.Length); }
                    Array.Clear(input, 0, input.Length);
                    await Task.Run((Action)process.WaitForExit);
                    if (process.ExitCode != 0) throw new IOException("Check the admin USB, current password, and write access, then try again.");
                }
                return true;
            } catch (Exception ex) { MessageBox.Show(this, ex.Message, Text); return false; }
            finally { upgrade.Enabled = manage.Enabled = action.Enabled = true; }
        }
    }
    static TextBox Secret(FlowLayoutPanel panel, string label) {
        panel.Controls.Add(new Label { AutoSize = true, Text = label });
        var field = new TextBox { Width = 320, UseSystemPasswordChar = true, MaxLength = 256 };
        panel.Controls.Add(field); return field;
    }
    ProcessStartInfo Command(string arguments) {
        return new ProcessStartInfo(Path.Combine(root,"lab.exe"), arguments) {
            WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true
        };
    }
    void StopServer() {
        if (server == null) return;
        try { if (!server.HasExited) { server.Kill(); server.WaitForExit(3000); } }
        finally { server.Dispose(); server = null; }
    }
    void Browse() {
        try { Process.Start(new ProcessStartInfo(address.AbsoluteUri) { UseShellExecute = true }); }
        catch { status.Text = "Open this address in your browser: " + address; }
    }
    async Task StartClassroom() {
        upgrade.Visible = false;
        action.Enabled = manage.Enabled = false; status.Text = "Checking classroom activation…";
        try {
            StopServer();
            var listener = new TcpListener(IPAddress.Loopback, 0);
            listener.Start();
            int port = ((IPEndPoint)listener.LocalEndpoint).Port;
            listener.Stop();
            address = new Uri("http://127.0.0.1:" + port + "/");
            var start = Command("--port " + port);
            start.EnvironmentVariables["LAB_HOME"] = File.Exists(License) ? Home : root;
            server = Process.Start(start);
            var deadline = DateTime.UtcNow.AddSeconds(60);
            while (DateTime.UtcNow < deadline) {
                await Task.Delay(250);
                if (IsDisposed || server == null) return;
                if (server.HasExited) throw new IOException("The classroom server stopped during startup.");
                var request = (HttpWebRequest)WebRequest.Create(new Uri(address, "api/v1/status"));
                request.Proxy = null;
                try {
                    using (var response = await request.GetResponseAsync())
                    using (var reader = new StreamReader(response.GetResponseStream())) {
                        if (!(await reader.ReadToEndAsync()).Contains("\"licensed\":true")) throw new IOException("Unexpected classroom response.");
                    }
                    locked = false; action.Enabled = manage.Enabled = true; action.Text = "Open classroom";
                    status.Text = "Classroom is running. Close this window to end the session.";
                    upgrade.Visible = true;
                    Browse(); return;
                } catch (WebException ex) {
                    using (var response = ex.Response as HttpWebResponse) {
                        if (response == null) continue;
                        if ((int)response.StatusCode != 451) throw;
                    }
                }
                    StopServer();
                    locked = true; manage.Enabled = action.Enabled = true; action.Text = "Activate this PC…";
                    status.Text = "Insert your private admin USB to activate this classroom.";
                    return;
            }
            throw new IOException("Classroom startup timed out. Close and reopen the lab.");
        } catch (Exception ex) { StopServer(); status.Text = ex.Message; }
    }
    [STAThread] static void Main() { Application.EnableVisualStyles(); Application.Run(new ClassroomLauncher()); }
}

using System;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ElNahas
{
    internal static class Program
    {
        public const int Port = 8080;

        [STAThread]
        private static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            string url = ResolveUrl(args);
            Application.Run(new MainForm(url));
        }

        /// <summary>عنوان السيرفر: من server-url.txt جنب البرنامج، أو --url=، أو محلي</summary>
        public static string ResolveUrl(string[] args)
        {
            foreach (var a in args)
                if (a.StartsWith("--url=", StringComparison.OrdinalIgnoreCase)) return Normalize(a.Substring(6));
            try
            {
                var f = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "server-url.txt");
                if (File.Exists(f))
                {
                    var t = File.ReadAllText(f).Trim();
                    if (t.Length > 0) return Normalize(t);
                }
            }
            catch { }
            return "http://localhost:" + Port + "/";
        }

        /// <summary>0.36.188r: البورت واحد بس (8080). مفيش تدوير على مدى بورتات —
        /// لو العنوان مش بيرد، بنجرّب localhost:8080 وخلاص، ونقول السبب للمستخدم.</summary>
        public static string Discover(string preferred)
        {
            if (Alive(preferred)) return preferred;
            var local = "http://localhost:" + Port + "/";
            if (local != preferred && Alive(local)) return local;
            return preferred;
        }

        public static bool Alive(string url)
        {
            try
            {
                using (var h = new HttpClient { Timeout = TimeSpan.FromSeconds(1.2) })
                {
                    var r = h.GetAsync(new Uri(new Uri(url), "api/hello")).GetAwaiter().GetResult();
                    if (!r.IsSuccessStatusCode) return false;
                    var t = r.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                    return t.IndexOf("nahhas-server", StringComparison.OrdinalIgnoreCase) >= 0;
                }
            }
            catch { return false; }
        }

        public static string Normalize(string u)
        {
            u = (u ?? "").Trim();
            if (u.Length == 0) return "http://localhost:" + Port + "/";
            if (!u.StartsWith("http", StringComparison.OrdinalIgnoreCase)) u = "http://" + u;
            if (!u.EndsWith("/")) u += "/";
            return u;
        }
        /// <summary>مسار ملف السيرفر جنب العميل (..\ElNahas-Server.exe)</summary>
        public static string ServerExe()
        {
            try
            {
                var dir = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".."));
                foreach (var n in new[] { "ElNahas-Server.exe", "El-Nahas-Server.exe", "Server2.exe" })
                {
                    var p = Path.Combine(dir, n);
                    if (File.Exists(p)) return p;
                }
            }
            catch { }
            return null;
        }

        /// <summary>0.36.188m: لو السيرفر مش شغال، العميل بيشغّله بنفسه وينتظر لحد ما يرد.
        /// المستخدم بيدوس أيقونة واحدة — مفيش «مفيش اتصال» وهو مش عامل حاجة غلط.</summary>
        /* 0.36.188q: آخر سبب فشل كتبه السيرفر نفسه (مثلاً البورت مشغول ببرنامج تاني) */
        public static string LastServerError()
        {
            try
            {
                var srv = ServerExe();
                if (string.IsNullOrEmpty(srv)) return "";
                var f = Path.Combine(Path.GetDirectoryName(srv), "data", "last-error.txt");
                if (!System.IO.File.Exists(f)) return "";
                if (System.IO.File.GetLastWriteTime(f) < System.DateTime.Now.AddMinutes(-10)) return "";
                var t = System.IO.File.ReadAllText(f).Trim();
                /* أول سطر = الوقت، الباقي = الرسالة */
                var i = t.IndexOf(' ');
                var msg = i > 0 ? t.Substring(i + 1).Trim() : t;
                return msg.Length > 400 ? msg.Substring(0, 400) : msg;
            }
            catch { return ""; }
        }

        public static string FailReason = "";

        /// <summary>سبب فشل مكتوب من السيرفر نفسه بعد ما بدأنا ننتظر (مش سبب قديم مني)</summary>
        private static string FreshServerError(DateTime since)
        {
            try
            {
                var srv = ServerExe();
                if (string.IsNullOrEmpty(srv)) return "";
                var f = Path.Combine(Path.GetDirectoryName(srv), "data", "last-error.txt");
                if (!File.Exists(f)) return "";
                if (File.GetLastWriteTime(f) < since.AddSeconds(-1)) return "";
                var t = File.ReadAllText(f).Trim();
                var i = t.IndexOf(' ');
                var msg = i > 0 ? t.Substring(i + 1).Trim() : t;
                return msg.Length > 400 ? msg.Substring(0, 400) : msg;
            }
            catch { return ""; }
        }

        public static async System.Threading.Tasks.Task<bool> EnsureServer(string url)
        {
            FailReason = "";
            if (Alive(url)) return true;
            var srv = ServerExe();
            if (string.IsNullOrEmpty(srv))
            {
                FailReason = "ملف السيرفر (ElNahas-Server.exe) مش موجود جنب البرنامج.";
                return false;
            }
            /* ملف السيرفر المفروض يكون كبير (~100 ميجا). لو صغير يبقى التثبيت ما كملش
               (غالبًا نسخة قديمة كانت شغالة ومنعت الكتابة فوق الملف). */
            try
            {
                var sz = new FileInfo(srv).Length;
                if (sz < 20L * 1024 * 1024)
                {
                    FailReason = "ملف السيرفر ناقص (" + (sz / 1048576) + " ميجا بس) — التثبيت ما كملش. شغّل ملف التثبيت تاني.";
                    return false;
                }
            }
            catch { }
            var started = DateTime.Now;
            try
            {
                var psi = new System.Diagnostics.ProcessStartInfo(srv, "--no-open --service")
                {
                    WorkingDirectory = Path.GetDirectoryName(srv),
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                System.Diagnostics.Process.Start(psi);
            }
            catch (Exception ex)
            {
                FailReason = "مقدرتش أشغّل ملف السيرفر: " + ex.Message;
                return false;
            }
            /* بنستنى ٢٤ ثانية بالكتير — وأول ما السيرفر يكتب سبب فشل، بنقف فورًا ونعرضه */
            for (int i = 0; i < 60; i++)
            {
                await System.Threading.Tasks.Task.Delay(400);
                if (Alive(url)) return true;
                var why = FreshServerError(started);
                if (!string.IsNullOrEmpty(why)) { FailReason = why; return false; }
            }
            var last = LastServerError();
            if (!string.IsNullOrEmpty(last)) FailReason = last;
            return false;
        }

    }

    internal sealed class MainForm : Form
    {
        private string _url;
        private readonly WebView2 _web;
        private readonly Label _msg;
        private readonly Panel _offline;
        private readonly Timer _retry;
        private readonly string _appName;

        public MainForm(string url)
        {
            _url = url;
            _appName = ReadAppName();
            Text = _appName;
            Width = 1280; Height = 860;
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(900, 600);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            BackColor = Color.FromArgb(245, 247, 250);

            _web = new WebView2 { Dock = DockStyle.Fill, Visible = false };
            Controls.Add(_web);

            _offline = new Panel { Dock = DockStyle.Fill, BackColor = Color.FromArgb(245, 247, 250), Visible = false };
            var box = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 5 };
            box.RowStyles.Add(new RowStyle(SizeType.Percent, 40));
            box.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            box.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            box.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            box.RowStyles.Add(new RowStyle(SizeType.Percent, 60));
            _msg = new Label
            {
                Text = "مفيش اتصال بالسيرفر",
                Font = new Font("Segoe UI", 20F, FontStyle.Bold),
                ForeColor = Color.FromArgb(180, 35, 24),
                TextAlign = ContentAlignment.MiddleCenter,
                AutoSize = true,
                Anchor = AnchorStyles.None
            };
            var sub = new Label
            {
                Text = "اتأكد إن جهاز السيرفر شغال ومفتوح على الشبكة. العنوان: " + _url,
                Font = new Font("Segoe UI", 11F),
                ForeColor = Color.FromArgb(70, 85, 105),
                TextAlign = ContentAlignment.MiddleCenter,
                AutoSize = true,
                Anchor = AnchorStyles.None,
                MaximumSize = new Size(760, 0)
            };
            var btn = new Button
            {
                Text = "جرّب تاني",
                AutoSize = true,
                Padding = new Padding(18, 8, 18, 8),
                Font = new Font("Segoe UI", 11F),
                Anchor = AnchorStyles.None
            };
            btn.Click += (s, e) => { Hide(); _ = Navigate(); };
            box.Controls.Add(new Label { Text = "", AutoSize = true }, 0, 0);
            box.Controls.Add(_msg, 0, 1);
            box.Controls.Add(sub, 0, 2);
            box.Controls.Add(btn, 0, 3);
            box.Controls.Add(new Label { Text = "", AutoSize = true }, 0, 4);
            _offline.Controls.Add(box);
            Controls.Add(_offline);

            _retry = new Timer { Interval = 5000 };
            _retry.Tick += (s, e) => { if (_offline.Visible) { _ = Navigate(); } };

            Load += async (s, e) => { await Init(); };
        }

        private static string ReadAppName()
        {
            try
            {
                var f = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app-name.txt");
                if (File.Exists(f))
                {
                    var t = File.ReadAllText(f).Trim();
                    if (t.Length > 0) return t;
                }
            }
            catch { }
            return "برنامج المستشفى";
        }

        /// <summary>0.36.188c: هل البرنامج شغّال كمسؤول؟ — بيغيّر مكان بيانات WebView2</summary>
        private static bool IsAdmin()
        {
            try
            {
                var id = System.Security.Principal.WindowsIdentity.GetCurrent();
                return new System.Security.Principal.WindowsPrincipal(id)
                    .IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator);
            }
            catch { return false; }
        }

        /// <summary>مجلد بيانات WebView2 صريح — مش جنب الـEXE (اللي ممكن يكون في Program Files ومش قابل للكتابة)</summary>
        private static string UdfPath(bool alt)
        {
            var b = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ElNahas", alt ? "WebView2-Admin" : "WebView2");
            try { Directory.CreateDirectory(b); } catch { }
            return b;
        }

        private async System.Threading.Tasks.Task Init()
        {
            /* 0.36.188m: نضمن إن السيرفر شغال — لو مش شغال بنشغّله ونستنى */
            try
            {
                var _f = await System.Threading.Tasks.Task.Run(() => Program.Discover(_url));
                if (!string.IsNullOrEmpty(_f)) _url = _f;
                if (!Program.Alive(_url))
                {
                    _msg.Text = "بشغّل السيرفر…";
                    _offline.Visible = true; _offline.BringToFront();
                    var up = await System.Threading.Tasks.Task.Run(() => Program.EnsureServer(_url));
                    var _f2 = await System.Threading.Tasks.Task.Run(() => Program.Discover(_url));
                    if (!string.IsNullOrEmpty(_f2)) _url = _f2;
                    if (!up && !Program.Alive(_url))
                    {
                        var srvPath = Program.ServerExe();
                        _msg.Text = "مفيش اتصال بالسيرفر";
                        ShowOffline();
                        var _why = !string.IsNullOrEmpty(Program.FailReason) ? Program.FailReason : Program.LastServerError();
                        MessageBox.Show(
                            (string.IsNullOrEmpty(_why)
                                ? "السيرفر مش شغال ومقدرتش أشغّله.\n\n" +
                                  (string.IsNullOrEmpty(srvPath) ? "ملف السيرفر (ElNahas-Server.exe) مش موجود جنب البرنامج." : "شغّله بإيدك من: " + srvPath) +
                                  "\n\nولو ظهرت رسالة خطأ، ابعتها."
                                : "السيرفر مش شغال.\n\nالسبب:\n" + _why +
                                  (string.IsNullOrEmpty(srvPath) ? "" : "\n\nمكان السيرفر: " + srvPath)),
                            "السيرفر", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                        return;
                    }
                }
            }
            catch { }

            /* 0.36.188c: نسأل الأول: المكوّن متسطّب ولا لأ؟ — ده اللي بيفرّق بين
               «محتاج مكوّن WebView2» (مش متسطّب) و«المكوّن موجود بس فشل تشغيله» (سبب تاني خالص). */
            bool runtimeMissing = false;
            string runtimeVer = "";
            try { runtimeVer = CoreWebView2Environment.GetAvailableBrowserVersionString(); }
            catch (WebView2RuntimeNotFoundException) { runtimeMissing = true; }
            catch { }

            Exception last = null;
            /* محاولة ١: المجلد العادي. محاولة ٢: مجلد منفصل — لما البرنامج يشتغل كمسؤول
               والعادي فيه نسخة شغالة بصلاحيات أقل، الاتصال بيها بيرجع RPC_E_DISCONNECTED. */
            foreach (var alt in new[] { false, true })
            {
                try
                {
                    var env = await CoreWebView2Environment.CreateAsync(null, UdfPath(alt));
                    await _web.EnsureCoreWebView2Async(env);
                    _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                    _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
                    _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
                    _web.CoreWebView2.Settings.IsZoomControlEnabled = true;
                    WirePopups(_web.CoreWebView2);
                    _web.CoreWebView2.DocumentTitleChanged += (s2, e2) => { try { Text = _appName + " — " + _web.CoreWebView2.DocumentTitle; } catch { } };
                    _web.CoreWebView2.NavigationCompleted += (s2, e2) => { if (e2.IsSuccess) { ShowApp(); } else { ShowOffline(); } };
                    await Navigate();
                    _retry.Start();
                    return;
                }
                catch (Exception ex) { last = ex; }
            }
            ShowEngineError(last, runtimeMissing, runtimeVer);
        }

        /// <summary>رسالة الخطأ الحقيقية: بتفرّق بين «المكوّن مش موجود» و«موجود بس فشل»، وبتطبع الكود</summary>
        private void ShowEngineError(Exception ex, bool runtimeMissing, string runtimeVer)
        {
            ShowOffline();
            var hr = ex != null ? ex.HResult : 0;
            var code = "0x" + ((uint)hr).ToString("X8");
            var admin = IsAdmin() ? "أيوه" : "لأ";

            if (runtimeMissing)
            {
                _msg.Text = "محتاج مكوّن WebView2";
                var go = MessageBox.Show(
                    "مكوّن WebView2 Runtime من مايكروسوفت مش متسطّب على الجهاز (مجاني، مرة واحدة).\n" +
                    "أفتح صفحة التنزيل دلوقتي؟ وبعد ما يتسطّب افتح البرنامج تاني.\n\n" +
                    "وإلى أن يتسطّب، البرنامج شغّال عادي من المتصفح على " + _url,
                    "مكوّن WebView2", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (go == DialogResult.Yes)
                {
                    try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(
                        "https://go.microsoft.com/fwlink/p/?LinkId=2124703") { UseShellExecute = true }); } catch { }
                }
                return;
            }

            _msg.Text = "محرك العرض مش عارف يشتغل";
            var sb = new System.Text.StringBuilder();
            sb.AppendLine("مكوّن WebView2 متسطّب على الجهاز (" + (string.IsNullOrEmpty(runtimeVer) ? "نسخة غير معروفة" : runtimeVer) + ")");
            sb.AppendLine("بس تشغيله فشل — يعني المشكلة مش في التسطيب.");
            sb.AppendLine();
            sb.AppendLine("الكود: " + code);
            if (ex != null) sb.AppendLine("النوع: " + ex.GetType().Name);
            if (ex != null) sb.AppendLine("التفاصيل: " + ex.Message);
            sb.AppendLine("البرنامج شغّال كمسؤول؟ " + admin);
            sb.AppendLine();
            sb.AppendLine("افتح البرنامج في المتصفح دلوقتي؟ (شغّال عادي على " + _url + ")");
            var open = MessageBox.Show(sb.ToString(), "محرك العرض", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
            if (open == DialogResult.Yes)
            {
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(_url) { UseShellExecute = true }); } catch { }
            }
        }

        /// <summary>نوافذ الطباعة: البرنامج بيفتح نافذة جديدة (window.open) لكل مستند A4 — لازم تفتح في نافذة WebView2 وإلا الطباعة تفشل</summary>
        private void WirePopups(CoreWebView2 core)
        {
            core.NewWindowRequested += async (s, e) =>
            {
                var deferral = e.GetDeferral();
                try
                {
                    var pf = new PopupForm(_appName, core.Environment);
                    pf.Show();
                    await pf.Ready();
                    e.NewWindow = pf.Browser.CoreWebView2;
                    pf.BringToFront();
                }
                catch
                {
                    try
                    {
                        e.Handled = true;
                        if (!string.IsNullOrEmpty(e.Uri) && e.Uri.StartsWith("http"))
                            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(e.Uri) { UseShellExecute = true });
                    }
                    catch { }
                }
                finally { deferral.Complete(); }
            };
        }

        private async System.Threading.Tasks.Task Navigate()
        {
            try
            {
                var ok = await IsAlive(_url);
                if (!ok) { ShowOffline(); return; }
                if (_web.CoreWebView2 == null) return;
                _web.CoreWebView2.Navigate(_url);
            }
            catch { ShowOffline(); }
        }

        private static async System.Threading.Tasks.Task<bool> IsAlive(string url)
        {
            try
            {
                using (var h = new HttpClient { Timeout = TimeSpan.FromSeconds(4) })
                {
                    var r = await h.GetAsync(new Uri(new Uri(url), "version.json"));
                    return r.IsSuccessStatusCode;
                }
            }
            catch { return false; }
        }

        private void ShowApp()
        {
            _offline.Visible = false;
            _web.Visible = true;
            _web.BringToFront();
        }

        private void ShowOffline()
        {
            _web.Visible = false;
            _offline.Visible = true;
            _offline.BringToFront();
        }
    }

    /// <summary>نافذة مستند/طباعة (window.open من البرنامج)</summary>
    internal sealed class PopupForm : Form
    {
        public readonly WebView2 Browser;
        private readonly CoreWebView2Environment _env;
        private readonly System.Threading.Tasks.TaskCompletionSource<bool> _ready =
            new System.Threading.Tasks.TaskCompletionSource<bool>();

        public PopupForm(string appName, CoreWebView2Environment env)
        {
            _env = env;
            Text = appName;
            Width = 980; Height = 1000;
            StartPosition = FormStartPosition.CenterScreen;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            Browser = new WebView2 { Dock = DockStyle.Fill };
            Controls.Add(Browser);
            Load += async (s, e) =>
            {
                try
                {
                    await Browser.EnsureCoreWebView2Async(_env);
                    Browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
                    Browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
                    Browser.CoreWebView2.DocumentTitleChanged += (a, b) =>
                    { try { Text = appName + " — " + Browser.CoreWebView2.DocumentTitle; } catch { } };
                    _ready.TrySetResult(true);
                }
                catch { _ready.TrySetException(new Exception("WebView2")); }
            };
        }

        public System.Threading.Tasks.Task Ready() { return _ready.Task; }
    }
}

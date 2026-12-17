// Aura — pasek zadań: chowanie paska Windows, lista otwartych okien, przełączanie i skróty systemowe.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class AuraTaskbar {
  // Oddanie systemowi nieużywanej pamięci pomocnika paska; wołane co minutę
  [DllImport("kernel32.dll")] static extern bool SetProcessWorkingSetSize(IntPtr p, IntPtr min, IntPtr max);
  public static void Trim() { try { GC.Collect(); GC.WaitForPendingFinalizers(); SetProcessWorkingSetSize(System.Diagnostics.Process.GetCurrentProcess().Handle, (IntPtr)(-1), (IntPtr)(-1)); } catch { } }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern void SwitchToThisWindow(IntPtr h, bool alt);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int val, int size);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder s, ref int n);
  [DllImport("shell32.dll")] static extern IntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public RECT rc; public IntPtr lParam; }

  const uint ABM_GETSTATE = 4, ABM_SETSTATE = 10;
  const int ABS_AUTOHIDE = 1;
  const int GWL_EXSTYLE = -20, WS_EX_TOOLWINDOW = 0x80, WS_EX_APPWINDOW = 0x40000, WS_EX_NOACTIVATE = 0x8000000;

  static APPBARDATA Bar() { var d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = FindWindow("Shell_TrayWnd", null); return d; }
  static List<IntPtr> Trays() {
    var l = new List<IntPtr>();
    IntPtr p = FindWindow("Shell_TrayWnd", null); if (p != IntPtr.Zero) l.Add(p);
    IntPtr s = IntPtr.Zero;
    while ((s = FindWindowEx(IntPtr.Zero, s, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) l.Add(s);
    return l;
  }

  // stan paska Windows (bit 1 = autoukrywanie) — zapamiętywany, żeby po wyłączeniu wrócił dokładnie taki sam
  public static int GetState() { var d = Bar(); return (int)SHAppBarMessage(ABM_GETSTATE, ref d); }
  public static void Hide() {
    var d = Bar(); d.lParam = (IntPtr)ABS_AUTOHIDE; SHAppBarMessage(ABM_SETSTATE, ref d); // obszar roboczy = cały ekran
    foreach (var h in Trays()) ShowWindow(h, 0);                                       // i nie wyskakuje przy dolnej krawędzi
  }
  // Okienko ukrytych ikon Windowsa (Win+B, Enter) przy schowanym pasku Windows potrafiło zawisnąć na ekranie.
  // Gdy od ok. 3 s fokus jest na zwykłym oknie, a ono dalej widoczne — chowamy je (potem otwiera się normalnie, sprawdzone).
  // Menu podręczne ikony (#32768) i ukryte okna programów (ich menu) nie liczą się jako „kliknięcie obok”.
  static int flyAway = 0;
  public static bool OverflowGuard() {
    IntPtr f = FindWindow("TopLevelWindowForOverflowXamlIsland", null);
    if (f == IntPtr.Zero || !IsWindowVisible(f)) { flyAway = 0; return false; }
    IntPtr fg = GetForegroundWindow();
    var cls = new StringBuilder(64); if (fg != IntPtr.Zero) GetClassName(fg, cls, 64);
    if (fg == f || fg == IntPtr.Zero || !IsWindowVisible(fg) || cls.ToString() == "#32768") { flyAway = 0; return false; }
    if (++flyAway < 6) return false;
    flyAway = 0; ShowWindow(f, 0); return true;
  }
  public static void Restore(int state) {
    foreach (var h in Trays()) ShowWindow(h, 5);
    if (state >= 0) { var d = Bar(); d.lParam = (IntPtr)state; SHAppBarMessage(ABM_SETSTATE, ref d); }
  }

  // Rezerwacja miejsca na pasek Aury (AppBar), jak robi to pasek Windows: zmaksymalizowane okna kończą się nad nim.
  // Wszystko w prawdziwych pikselach ekranu (proces „DPI aware”); wysokość przelicza Aura wg skalowania ekranu.
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  static IntPtr appBar = IntPtr.Zero;
  // Prostokąty okien i ekranu w prawdziwych pikselach. Samo SetProcessDPIAware zapamiętuje skalę z chwili startu:
  // pomocnik uruchomiony, gdy monitor na moment był w 100% (wybudzenie, ponowne podłączenie), dostawał potem przy 150%
  // okna pomniejszone 1,5 raza — zmaksymalizowane okno „nie sięgało” paska i pasek się nie chował. Per-monitor v2 tego nie ma.
  public static void DpiAware() {
    try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch { }
    SetProcessDPIAware();
  }
  public static void Reserve(long hv, int height) {
    DpiAware();
    IntPtr h = new IntPtr(hv);
    var d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = h;
    if (appBar != h) { Unreserve(); d.uCallbackMessage = 0x8000 + 77; SHAppBarMessage(0 /*ABM_NEW*/, ref d); appBar = h; }
    int sw = GetSystemMetrics(0), sh = GetSystemMetrics(1);
    d.uEdge = 3; /*ABE_BOTTOM*/ d.rc.L = 0; d.rc.R = sw; d.rc.T = sh - height; d.rc.B = sh;
    SHAppBarMessage(2 /*ABM_QUERYPOS*/, ref d);
    d.rc.T = d.rc.B - height;
    SHAppBarMessage(3 /*ABM_SETPOS*/, ref d);
  }
  public static void Unreserve() {
    if (appBar == IntPtr.Zero) return;
    var d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = appBar;
    SHAppBarMessage(1 /*ABM_REMOVE*/, ref d); appBar = IntPtr.Zero;
  }

  static string ProcPath(uint pid) {
    IntPtr p = OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
    if (p == IntPtr.Zero) return "";
    try { var sb = new StringBuilder(1024); int n = sb.Capacity; return QueryFullProcessImageName(p, 0, sb, ref n) ? sb.ToString() : ""; }
    finally { CloseHandle(p); }
  }

  // okna jak na pasku zadań: widoczne, bez właściciela, nie narzędziowe, nie ukryte przez system (DWM cloak), z tytułem
  // linia: hwnd \t pid \t zminimalizowane \t aktywne \t zmaksymalizowane \t ścieżka exe \t tytuł
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  public static string Windows(uint ownPid) {
    var sb = new StringBuilder(); IntPtr fg = GetForegroundWindow();
    // pierwsza linia: proces aktywnej aplikacji (także gdy aktywne jest jej okienko poboczne, np. panel Messengera w Operze);
    // 0 = pulpit / pasek zadań
    uint fgPid = 0;
    if (fg != IntPtr.Zero) {
      var cls = new StringBuilder(64); GetClassName(fg, cls, 64); string c = cls.ToString();
      if (c != "Progman" && c != "WorkerW" && c != "Shell_TrayWnd" && c != "Shell_SecondaryTrayWnd") GetWindowThreadProcessId(fg, out fgPid);
    }
    sb.Append("FG\t").Append(fgPid).Append('\n');
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero) return true;
      int ex = GetWindowLong(h, GWL_EXSTYLE);
      if ((ex & WS_EX_APPWINDOW) == 0 && ((ex & WS_EX_TOOLWINDOW) != 0 || (ex & WS_EX_NOACTIVATE) != 0)) return true;
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      int len = GetWindowTextLength(h); if (len == 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid); if (pid == ownPid) return true;
      var t = new StringBuilder(len + 1); GetWindowText(h, t, t.Capacity);
      string title = t.ToString().Replace('\t', ' ').Replace('\n', ' ').Replace('\r', ' ');
      RECT r; GetWindowRect(h, out r);
      sb.Append(h.ToInt64()).Append('\t').Append(pid).Append('\t').Append(IsIconic(h) ? 1 : 0).Append('\t').Append(h == fg ? 1 : 0)
        .Append('\t').Append(IsZoomed(h) ? 1 : 0).Append('\t').Append(ProcPath(pid))
        .Append('\t').Append(r.L).Append(',').Append(r.T).Append(',').Append(r.R).Append(',').Append(r.B)
        .Append('\t').Append(title).Append('\n');
      return true;
    }, IntPtr.Zero);
    return sb.ToString();
  }

  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);

  [DllImport("user32.dll")] static extern void mouse_event(uint flags, int dx, int dy, uint data, UIntPtr extra);

  // Windows nie pozwala programowi z tła zabrać fokusu („foreground lock”), więc czasem okno się nie przełączało.
  // Sposób bez dotykania klawiatury: zerowy ruch myszy (system uznaje nas za źródło ostatniego wejścia), potem
  // SetForegroundWindow, a zapasowo SwitchToThisWindow. Wcześniejszy pusty klawisz + AttachThreadInput potrafił
  // zawiesić pomocnika i pomieszać stan klawiatury innej aplikacji (np. skróty wyciszenia w Discordzie).
  static void ForceForeground(IntPtr h) {
    mouse_event(0x0001, 0, 0, 0, UIntPtr.Zero); // MOUSEEVENTF_MOVE o 0 px — niewidoczne
    AllowSetForegroundWindow(-1);
    BringWindowToTop(h);
    SetForegroundWindow(h);
    if (GetForegroundWindow() != h) SwitchToThisWindow(h, true);
  }

  // klik w ikonę: zminimalizowane -> przywróć, aktywne -> zminimalizuj, inne -> na wierzch
  public static void Activate(long hv) {
    IntPtr h = new IntPtr(hv);
    if (IsIconic(h)) { ShowWindow(h, 9); ForceForeground(h); return; }
    if (GetForegroundWindow() == h) { ShowWindow(h, 6); return; }
    ForceForeground(h);
  }
  public static void Focus(long hv) { IntPtr h = new IntPtr(hv); if (IsIconic(h)) ShowWindow(h, 9); ForceForeground(h); }
  public static void Close(long hv) { PostMessage(new IntPtr(hv), 0x10, IntPtr.Zero, IntPtr.Zero); }

  // Start = Win, szybkie ustawienia = Win+A, powiadomienia i kalendarz = Win+N
  public static void Keys(string what) {
    byte k = what == "quick" ? (byte)0x41 : what == "notif" ? (byte)0x4E : (byte)0;
    keybd_event(0x5B, 0, 0, UIntPtr.Zero);
    if (k != 0) { keybd_event(k, 0, 0, UIntPtr.Zero); keybd_event(k, 0, 2, UIntPtr.Zero); }
    keybd_event(0x5B, 0, 2, UIntPtr.Zero);
  }
}

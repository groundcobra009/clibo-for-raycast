import { showHUD, showToast, Toast, LocalStorage } from "@raycast/api";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as os from "os";

const execAsync = promisify(exec);
const PID_FILE = `${os.homedir()}/.clibo_monitor_pid`;
const MONITOR_SCRIPT = `${os.homedir()}/.clibo_monitor.sh`;
const PENDING_FILE = `${os.homedir()}/.clibo_pending`;
const STORAGE_KEY = "clibo_history";

export default async function Command() {
  try {
    // Check if already recording
    if (fs.existsSync(PID_FILE)) {
      const pid = fs.readFileSync(PID_FILE, "utf-8").trim();
      try {
        await execAsync(`kill -0 ${pid}`);
        await showHUD("⚠️ すでに記録中です");
        return;
      } catch {}
    }

    // Clear history
    await LocalStorage.removeItem(STORAGE_KEY);
    if (fs.existsSync(PENDING_FILE)) {
      fs.writeFileSync(PENDING_FILE, "");
    }

    const script = `#!/bin/bash
export LANG=ja_JP.UTF-8
export LC_ALL=ja_JP.UTF-8
LAST_CLIP=""
while true; do
  CURRENT=$(pbpaste 2>/dev/null)
  if [ "$CURRENT" != "$LAST_CLIP" ] && [ -n "$CURRENT" ]; then
    LAST_CLIP="$CURRENT"
    printf "%s\\n" "$CURRENT" >> ~/.clibo_pending
    echo "---CLIBO_SEP---" >> ~/.clibo_pending
  fi
  sleep 0.5
done
`;
    fs.writeFileSync(MONITOR_SCRIPT, script);
    fs.chmodSync(MONITOR_SCRIPT, "755");

    const { stdout } = await execAsync(`nohup ${MONITOR_SCRIPT} > /dev/null 2>&1 & echo $!`);
    fs.writeFileSync(PID_FILE, stdout.trim());

    await showHUD("🟢 記録開始！");
  } catch (error) {
    await showToast({ style: Toast.Style.Failure, title: "記録開始に失敗" });
  }
}

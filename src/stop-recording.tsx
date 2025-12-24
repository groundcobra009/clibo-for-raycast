import { showHUD, showToast, Toast, LocalStorage } from "@raycast/api";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as os from "os";

const execAsync = promisify(exec);
const PID_FILE = `${os.homedir()}/.clibo_monitor_pid`;
const PENDING_FILE = `${os.homedir()}/.clibo_pending`;
const STORAGE_KEY = "clibo_history";
const INDEX_KEY = "clibo_paste_index";

interface ClipboardItem {
  id: string;
  content: string;
  timestamp: number;
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export default async function Command() {
  try {
    // Stop monitoring process
    if (fs.existsSync(PID_FILE)) {
      const pid = fs.readFileSync(PID_FILE, "utf-8").trim();
      await execAsync(`kill ${pid} 2>/dev/null || true`);
      try { fs.unlinkSync(PID_FILE); } catch {}
    }

    // Import pending items
    let count = 0;
    if (fs.existsSync(PENDING_FILE)) {
      const content = fs.readFileSync(PENDING_FILE, "utf-8");
      const entries = content.split("\n---CLIBO_SEP---\n").filter(e => e.trim());

      const savedHistory = await LocalStorage.getItem<string>(STORAGE_KEY);
      let history: ClipboardItem[] = savedHistory ? JSON.parse(savedHistory) : [];

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i].trim();
        if (entry && !history.find(item => item.content === entry)) {
          history.push({
            id: generateId(),
            content: entry,
            timestamp: Date.now() - (entries.length - i) * 1000,
          });
          count++;
        }
      }

      await LocalStorage.setItem(STORAGE_KEY, JSON.stringify(history));
      fs.writeFileSync(PENDING_FILE, "");
    }

    // Reset paste index
    await LocalStorage.setItem(INDEX_KEY, "0");

    await showHUD(`🔴 記録停止（${count}件）`);
  } catch (error) {
    await showToast({ style: Toast.Style.Failure, title: "記録停止に失敗" });
  }
}

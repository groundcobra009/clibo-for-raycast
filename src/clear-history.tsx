import { showHUD, LocalStorage } from "@raycast/api";
import * as fs from "fs";
import * as os from "os";

const PENDING_FILE = `${os.homedir()}/.clibo_pending`;
const STORAGE_KEY = "clibo_history";
const INDEX_KEY = "clibo_paste_index";

export default async function Command() {
  await LocalStorage.removeItem(STORAGE_KEY);
  await LocalStorage.setItem(INDEX_KEY, "0");
  
  if (fs.existsSync(PENDING_FILE)) {
    fs.writeFileSync(PENDING_FILE, "");
  }

  await showHUD("🗑️ 履歴を削除しました");
}

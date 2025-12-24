import { Clipboard, showHUD, LocalStorage } from "@raycast/api";

const STORAGE_KEY = "clibo_history";
const INDEX_KEY = "clibo_paste_index";

interface ClipboardItem {
  id: string;
  content: string;
  timestamp: number;
}

export default async function Command() {
  const savedHistory = await LocalStorage.getItem<string>(STORAGE_KEY);
  const items: ClipboardItem[] = savedHistory ? JSON.parse(savedHistory) : [];

  if (items.length === 0) {
    await showHUD("❌ 履歴がありません");
    return;
  }

  // Get current index
  const savedIndex = await LocalStorage.getItem<string>(INDEX_KEY);
  let index = savedIndex ? parseInt(savedIndex, 10) : 0;

  // Paste current item
  const item = items[index];
  await Clipboard.paste(item.content);

  // Move to next
  const nextIndex = (index + 1) % items.length;
  await LocalStorage.setItem(INDEX_KEY, nextIndex.toString());

  await showHUD(`📋 ${index + 1}/${items.length}`);
}

import {
  List,
  ActionPanel,
  Action,
  Clipboard,
  showHUD,
  showToast,
  Toast,
  LocalStorage,
  Icon,
  Color,
  confirmAlert,
  Alert,
} from "@raycast/api";
import { useState, useEffect } from "react";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as os from "os";

const execAsync = promisify(exec);
const PID_FILE = `${os.homedir()}/.clibo_monitor_pid`;
const MONITOR_SCRIPT = `${os.homedir()}/.clibo_monitor.sh`;
const PENDING_FILE = `${os.homedir()}/.clibo_pending`;
const STORAGE_KEY = "clibo_history";

interface ClipboardItem {
  id: string;
  content: string;
  timestamp: number;
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatTimestamp(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

function truncateText(text: string, maxLength: number = 80): string {
  const oneLine = text.replace(/\n/g, " ");
  if (oneLine.length <= maxLength) return oneLine;
  return oneLine.substring(0, maxLength) + "...";
}

export default function ClipboardHistory() {
  const [items, setItems] = useState<ClipboardItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [pasteIndex, setPasteIndex] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    await checkRecordingStatus();
    await loadHistory();
    setIsLoading(false);
  };

  const checkRecordingStatus = async () => {
    try {
      if (fs.existsSync(PID_FILE)) {
        const pid = fs.readFileSync(PID_FILE, "utf-8").trim();
        try {
          await execAsync(`kill -0 ${pid}`);
          setIsRecording(true);
        } catch {
          setIsRecording(false);
          try { fs.unlinkSync(PID_FILE); } catch {}
        }
      } else {
        setIsRecording(false);
      }
    } catch {
      setIsRecording(false);
    }
  };

  const loadHistory = async () => {
    // Import from pending file
    if (fs.existsSync(PENDING_FILE)) {
      try {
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
          }
        }
        
        await LocalStorage.setItem(STORAGE_KEY, JSON.stringify(history));
        fs.writeFileSync(PENDING_FILE, "");
        setItems(history);
      } catch {}
    } else {
      const savedHistory = await LocalStorage.getItem<string>(STORAGE_KEY);
      setItems(savedHistory ? JSON.parse(savedHistory) : []);
    }
    setPasteIndex(0);
  };

  const startRecording = async () => {
    try {
      // Clear history first
      await LocalStorage.removeItem(STORAGE_KEY);
      setItems([]);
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
    printf "%s\n" "$CURRENT" >> ~/.clibo_pending
    echo "---CLIBO_SEP---" >> ~/.clibo_pending
  fi
  sleep 0.5
done
`;
      fs.writeFileSync(MONITOR_SCRIPT, script);
      fs.chmodSync(MONITOR_SCRIPT, "755");
      
      const { stdout } = await execAsync(`nohup ${MONITOR_SCRIPT} > /dev/null 2>&1 & echo $!`);
      fs.writeFileSync(PID_FILE, stdout.trim());
      
      setIsRecording(true);
      setPasteIndex(0);
      await showHUD("🟢 記録開始！コピーを監視中...");
    } catch (error) {
      await showToast({ style: Toast.Style.Failure, title: "記録開始に失敗" });
    }
  };

  const stopRecording = async () => {
    try {
      if (fs.existsSync(PID_FILE)) {
        const pid = fs.readFileSync(PID_FILE, "utf-8").trim();
        await execAsync(`kill ${pid} 2>/dev/null || true`);
        try { fs.unlinkSync(PID_FILE); } catch {}
      }
      setIsRecording(false);
      
      // Import final items
      await loadHistory();
      
      const count = items.length;
      await showHUD(`🔴 記録停止（${count}件）- Enterで順番にペースト`);
    } catch (error) {
      await showToast({ style: Toast.Style.Failure, title: "記録停止に失敗" });
    }
  };

  const clearHistory = async () => {
    const confirmed = await confirmAlert({
      title: "履歴を削除",
      message: "すべての履歴を削除しますか？",
      primaryAction: { title: "削除", style: Alert.ActionStyle.Destructive },
    });
    
    if (confirmed) {
      await LocalStorage.removeItem(STORAGE_KEY);
      if (fs.existsSync(PENDING_FILE)) {
        fs.writeFileSync(PENDING_FILE, "");
      }
      setItems([]);
      setPasteIndex(0);
      await showHUD("🗑️ 履歴を削除しました");
    }
  };

  const pasteNext = async () => {
    if (items.length === 0) {
      await showHUD("履歴がありません");
      return;
    }
    
    const item = items[pasteIndex];
    await Clipboard.paste(item.content);
    
    const nextIndex = (pasteIndex + 1) % items.length;
    setPasteIndex(nextIndex);
    
    await showHUD(`ペースト ${pasteIndex + 1}/${items.length}`);
  };

  const getStatusText = () => {
    if (isRecording) {
      return "🟢 REC - 記録中";
    }
    if (items.length > 0) {
      return `📋 ${items.length}件 - 次: ${pasteIndex + 1}`;
    }
    return "📋 履歴なし";
  };

  return (
    <List
      isLoading={isLoading}
      navigationTitle={getStatusText()}
      searchBarPlaceholder="履歴を検索..."
    >
      <List.Section title={getStatusText()}>
        {items.map((item, index) => (
          <List.Item
            key={item.id}
            title={truncateText(item.content)}
            subtitle={formatTimestamp(item.timestamp)}
            icon={
              index === pasteIndex
                ? { source: Icon.ArrowRight, tintColor: Color.Green }
                : Icon.Clipboard
            }
            accessories={[{ text: `${index + 1}` }]}
            actions={
              <ActionPanel>
                <Action
                  title="ペースト（順番）"
                  icon={Icon.ArrowRight}
                  onAction={pasteNext}
                />
                
                <ActionPanel.Section title="記録">
                  {!isRecording ? (
                    <Action
                      title="🟢 記録を開始"
                      icon={Icon.Video}
                      shortcut={{ modifiers: ["cmd"], key: "r" }}
                      onAction={startRecording}
                    />
                  ) : (
                    <Action
                      title="🔴 記録を停止"
                      icon={Icon.Stop}
                      shortcut={{ modifiers: ["cmd"], key: "s" }}
                      onAction={stopRecording}
                    />
                  )}
                </ActionPanel.Section>

                <ActionPanel.Section>
                  <Action
                    title="🗑️ 履歴を削除"
                    icon={Icon.Trash}
                    style={Action.Style.Destructive}
                    shortcut={{ modifiers: ["cmd", "shift"], key: "delete" }}
                    onAction={clearHistory}
                  />
                  <Action
                    title="更新"
                    icon={Icon.ArrowClockwise}
                    shortcut={{ modifiers: ["cmd"], key: "." }}
                    onAction={loadData}
                  />
                </ActionPanel.Section>
              </ActionPanel>
            }
          />
        ))}
        
        {items.length === 0 && (
          <List.Item
            title="履歴がありません"
            subtitle="「記録を開始」してコピーしてください"
            icon={Icon.Info}
            actions={
              <ActionPanel>
                <ActionPanel.Section title="記録">
                  {!isRecording ? (
                    <Action
                      title="🟢 記録を開始"
                      icon={Icon.Video}
                      shortcut={{ modifiers: ["cmd"], key: "r" }}
                      onAction={startRecording}
                    />
                  ) : (
                    <Action
                      title="🔴 記録を停止"
                      icon={Icon.Stop}
                      shortcut={{ modifiers: ["cmd"], key: "s" }}
                      onAction={stopRecording}
                    />
                  )}
                </ActionPanel.Section>
              </ActionPanel>
            }
          />
        )}
      </List.Section>
    </List>
  );
}

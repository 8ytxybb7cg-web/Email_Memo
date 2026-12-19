# Email Memo 新版設定（只做一次）

新版功能：密碼保護、儲存後 60 分鐘自動過期、複製後 5 分鐘自動清空、
每日香港時間朝早 8 點同夜晚 7 點自動清空（喺嗰個鐘之內執行）。

## 步驟

1. 開返原本嗰個 Google Sheet，撳 Extensions（擴充功能）> Apps Script。
2. 將編輯器入面原本嘅 code 全部刪走，貼上 `Code.gs` 嘅全部內容，撳儲存。
3. 左邊齒輪 Project Settings（專案設定）> 最底 Script Properties（指令碼屬性）
   > Add script property：
   - Property：`MEMO_PASSWORD`
   - Value：你自己諗嘅長密碼（唔好用銀行或者 email 密碼，唔好話畀任何人知）
   - 撳 Save script properties。
4. 返去編輯器，上面函式下拉揀 `setupTriggers`，撳 Run（執行）。
   第一次會要求授權，跟住畫面揀你嘅 Google 帳戶 > Advanced（進階）
   > Go to ... (unsafe) > Allow（允許）。
   見到執行紀錄寫住「Setup done」就係成功。
5. 右上角 Deploy（部署）> Manage deployments（管理部署）> 鉛筆圖示
   > Version 揀 New version（新版本）> Deploy。
   唔好開新 deployment，咁條網址先至唔變。
6. 開 `test.html` 嗰頁，入密碼試一次：儲存、讀取、複製、清空都正常，
   先至話畀 Chii 仔知，將新版推上正式版 `index.html`。

## 注意

- 一部署新版 Apps Script，舊版 `index.html` 就會即刻用唔到（因為舊版冇密碼），
  所以揀唔返工嘅時間做，同埋做完即刻試 `test.html`。
- 新版內容存喺 Sheet 入面新開嘅 `EmailMemo` 分頁。
  舊版留低嘅內容喺原本嘅格仔入面，記得手動清走一次。
- 密碼只存喺 Script Properties，唔會出現喺 GitHub。
  唔記得密碼嘅話，返去第 3 步改過個 Value 就得。

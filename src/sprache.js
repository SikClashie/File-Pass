'use strict';
// Alle Texte der Oberfläche. Schlüssel ist der deutsche Text, {0} und {1} sind Platzhalter: [englisch, japanisch]
const TEXTE = {
  'ZURÜCK': ['BACK', '戻る'], 'NEUER ORDNER': ['NEW FOLDER', '新規フォルダー'], 'Neuer Ordner': ['New folder', '新しいフォルダー'], 'SUCHE': ['SEARCH', '検索'],
  'NACH NAME': ['BY NAME', '名前順'], 'NACH DATUM': ['BY DATE', '日付順'], 'NACH GRÖSSE': ['BY SIZE', 'サイズ順'], 'NAME': ['NAME', '名前'], 'GRÖSSE': ['SIZE', 'サイズ'], 'GEÄNDERT': ['MODIFIED', '更新日時'],
  'ALS LISTE': ['AS LIST', 'リスト表示'], 'ALS GEFLECHT': ['AS TREE', 'ツリー表示'], 'EXPLORER': ['EXPLORER', 'エクスプローラー'], 'EINSTELLUNGEN': ['SETTINGS', '設定'],
  'HIERHER KOPIEREN': ['COPY HERE', 'ここにコピー'], 'HIERHER VERSCHIEBEN': ['MOVE HERE', 'ここに移動'], 'ZWISCHENABLAGE  {0}': ['CLIPBOARD  {0}', 'クリップボード  {0}'], 'LEEREN': ['CLEAR', 'クリア'],
  'ORDNER': ['FOLDERS', 'フォルダー'], 'DATEIEN': ['FILES', 'ファイル'], 'UMFANG': ['SIZE', 'サイズ'], 'LAUFWERKE': ['DRIVES', 'ドライブ'], 'ÄSTE': ['BRANCHES', '枝'], 'TIEFE': ['DEPTH', '深さ'], 'PFAD': ['PATH', 'パス'],
  '{0} ORDNER   {1} DATEIEN': ['FOLDERS {0}   FILES {1}', 'フォルダー {0}   ファイル {1}'], '{0} ORDNER': ['FOLDERS {0}', 'フォルダー {0}'], '{0} DATEIEN': ['FILES {0}', 'ファイル {0}'], '… und {0} weitere': ['… and {0} more', '… 他 {0} 件'],
  'BILDER': ['PICTURES', '画像'], 'VIDEOS': ['VIDEOS', 'ビデオ'], 'MUSIK': ['MUSIC', 'ミュージック'], 'PROGRAMME': ['PROGRAMS', 'プログラム'], 'DOKUMENTE': ['DOCUMENTS', 'ドキュメント'], 'ANDERES': ['OTHER', 'その他'], 'DESKTOP': ['DESKTOP', 'デスクトップ'], 'DOWNLOADS': ['DOWNLOADS', 'ダウンロード'], 'ZULETZT': ['RECENT', '最近使用'], 'LAUFWERK': ['DRIVE', 'ドライブ'], 'BIS {0}': ['UP TO {0}', '{0} まで'],
  'KAMERA': ['CAMERA', 'カメラ'], 'MARKIEREN': ['SELECT', '選択'], 'keine app kann diese datei öffnen.': ['No app can open this file.', 'このファイルを開けるアプリがありません。'], 'kein dateimanager gefunden.': ['No file manager found.', 'ファイルマネージャーが見つかりません。'],
  'NICHTS GEFUNDEN': ['NOTHING FOUND', '見つかりません'], 'LEER': ['EMPTY', '空'], '(LEER)': ['(EMPTY)', '（空）'],
  'FILE DATA': ['FILE DATA', 'FILE DATA'], 'DIRECTORY': ['DIRECTORY', 'DIRECTORY'], 'EXTRACTED FILE': ['EXTRACTED FILE', 'EXTRACTED FILE'], 'EIN ORDNER': ['FOLDER', 'フォルダー'], 'OHNE ENDUNG': ['NO EXTENSION', '拡張子なし'], '{0} % DES ORDNERS': ['{0}% OF FOLDER', 'フォルダーの {0}%'],
  'AUSWAHL': ['SELECTION', '選択'], '{0} OBJEKT': ['{0} ITEM', '{0} 項目'], '{0} OBJEKTE': ['{0} ITEMS', '{0} 項目'],
  'ÖFFNEN': ['OPEN', '開く'], 'IN NEUEM TAB': ['IN NEW TAB', '新しいタブで開く'], 'KOPIEREN': ['COPY', 'コピー'], 'VERSCHIEBEN': ['MOVE', '移動'], 'UMBENENNEN': ['RENAME', '名前の変更'], 'LÖSCHEN': ['DELETE', '削除'], 'AUFHEBEN': ['DESELECT', '選択解除'], 'ABBRECHEN': ['CANCEL', 'キャンセル'], 'BEHALTEN': ['KEEP', '残す'], 'OK': ['OK', 'OK'], 'FERTIG': ['DONE', '完了'], 'ZURÜCKHOLEN': ['RESTORE', '元に戻す'],
  'ÜBERTRAGEN': ['TRANSFER', '転送'], 'nach {0}': ['to {0}', '宛先: {0}'], 'LÖSCHEN  /  NUR VORFÜHRUNG': ['DELETE  /  DEMO ONLY', '削除  /  デモのみ'],
  'Verschwindet nur aus dieser Ansicht. Auf der Platte bleibt alles, wie es ist.': ['Only disappears from this view. Nothing changes on the disk.', 'この画面から消えるだけです。ディスク上のファイルはそのまま残ります。'],
  '{0} ausgeblendet, nichts wurde gelöscht.': ['{0} hidden, nothing was deleted.', '{0} 件を非表示にしました。削除はしていません。'], 'Abgebrochen. Fertige Kopien bleiben liegen.': ['Cancelled. Finished copies are kept.', 'キャンセルしました。完了したコピーは残ります。'],
  '{0} Objekt kopiert': ['{0} item copied', '{0} 項目をコピーしました'], '{0} Objekte kopiert': ['{0} items copied', '{0} 項目をコピーしました'], '{0} Objekt verschoben': ['{0} item moved', '{0} 項目を移動しました'], '{0} Objekte verschoben': ['{0} items moved', '{0} 項目を移動しました'], ', {0} Verknüpfungen übersprungen': [', {0} links skipped', '、リンク {0} 件をスキップ'],
  '+ MERKEN': ['+ PIN', '+ ピン留め'], 'Diesen Ordner hier ablegen': ['Keep this folder here', 'このフォルダーをここに置く'], 'Liegt schon unten rechts.': ['Already at the bottom right.', 'すでに右下にあります。'], 'Diesen Ordner gibt es hier nicht mehr.': ['This folder no longer exists here.', 'このフォルダーはもうありません。'],
  'ANSICHT': ['APPEARANCE', '外観'], 'Farben der Oberfläche': ['Interface colours', '画面の配色'], 'HELL': ['LIGHT', 'ライト'], 'DUNKEL': ['DARK', 'ダーク'], 'WIE WINDOWS': ['SAME AS WINDOWS', 'Windows に合わせる'], 'SPRACHE': ['LANGUAGE', '言語'], 'Language, 言語': ['Sprache, 言語', 'Sprache, Language'], 'DEUTSCH': ['DEUTSCH', 'DEUTSCH'], 'ENGLISH': ['ENGLISH', 'ENGLISH'], '日本語': ['日本語', '日本語'],
  'VERSTECKTE ORDNER UND DATEIEN': ['HIDDEN FOLDERS AND FILES', '隠しフォルダーと隠しファイル'], 'Erscheinen blass zwischen den anderen': ['Shown faded among the others', '薄い色で表示します'], 'AUS': ['OFF', 'オフ'], 'AN': ['ON', 'オン'],
  'Mausrad vergrößert, Ziehen verschiebt, Doppelklick füllt den Schirm': ['Scroll to zoom, drag to pan, double-click for full screen', 'ホイールで拡大、ドラッグで移動、ダブルクリックで全画面'],
  'Abspielen': ['Play', '再生'], 'Anhalten': ['Pause', '一時停止'], 'Ton aus': ['Mute', 'ミュート'], 'Ton an': ['Unmute', 'ミュート解除'], 'Position': ['Position', '再生位置'], 'Lautstärke': ['Volume', '音量'], 'Vollbild': ['Full screen', '全画面表示'],
  'Dieses Format spielt die Vorschau nicht ab. Mit ÖFFNEN startet dein eigenes Programm.': ['The preview cannot play this format. OPEN starts your own program.', 'この形式はプレビューで再生できません。「開く」で既定のアプリを起動します。'],
  'Astgeflecht der Ordner': ['Tree of folders', 'フォルダーのツリー'], 'Tabs und Pfad': ['Tabs and path', 'タブとパス'], 'Vorheriger Tab': ['Previous tab', '前のタブ'], 'Nächster Tab': ['Next tab', '次のタブ'], 'Tab schließen (Strg+W)': ['Close tab (Ctrl+W)', 'タブを閉じる (Ctrl+W)'], 'Tab schließen': ['Close tab', 'タブを閉じる'], 'Neuer Tab (Strg+T)': ['New tab (Ctrl+T)', '新しいタブ (Ctrl+T)'], 'Neuer Tab': ['New tab', '新しいタブ'], 'Suchen (Strg+F)': ['Search (Ctrl+F)', '検索 (Ctrl+F)'], 'Suche leeren': ['Clear search', '検索をクリア'], 'Einstellungen (Strg+,)': ['Settings (Ctrl+,)', '設定 (Ctrl+,)'], 'Schließen': ['Close', '閉じる'], '{0} TREFFER': ['RESULTS {0}', '検索結果 {0}'], 'In den Unterordnern nichts gefunden.': ['Nothing found in the subfolders.', 'サブフォルダーには見つかりませんでした。'],
  'WEITERE': ['MORE', 'その他'], 'LÄUFT WEITER': ['NOW PLAYING', '再生中'], 'LÄUFT': ['RUNNING', '検索中'], 'ALLE LAUFWERKE': ['ALL DRIVES', 'すべてのドライブ'], '{0} ORDNER GEPRÜFT': ['{0} FOLDERS SCANNED', '{0} フォルダーを確認'],
  'WIRD GELESEN': ['READING', '読み込み中'],
  'Vorherige Seite': ['Previous page', '前のページ'],
  'Nächste Seite': ['Next page', '次のページ'],
  'Für die Vorschau zu groß. Mit ÖFFNEN startet dein eigenes Programm.': ['Too large for the preview. OPEN starts your own program.', 'プレビューには大きすぎます。「開く」で既定のアプリを起動します。'],
  'Diese Datei lässt sich nicht als Vorschau lesen.': ['This file cannot be previewed.', 'このファイルはプレビューできません。'],
  'Diese Datei ist mit einem Kennwort geschützt.': ['This file is password protected.', 'このファイルはパスワードで保護されています。'],
  'Die Vorschau zeigt nur den Anfang.': ['The preview only shows the beginning.', 'プレビューには先頭部分のみ表示されます。'],
  'DIAGRAMM': ['CHART', 'グラフ'],
  'EINGEBETTETES OBJEKT': ['EMBEDDED OBJECT', '埋め込みオブジェクト'],
  'BILD': ['PICTURE', '画像'],
  'KAFFEE SPENDIEREN': ['BUY ME A COFFEE', 'コーヒーをおごる'],
  'DOPPELKLICK': ['DOUBLE-CLICK', 'ダブルクリック'], 'ABSPIELEN': ['PLAY HERE', 'ここで再生'], 'Auf Lieder und Videos: hier abspielen oder mit dem Windows-Programm öffnen': ['On music and videos: play here or open in the Windows app', '音楽とビデオ：ここで再生、またはWindowsのアプリで開く'],
  'TONBILD': ['SOUND DISPLAY', 'サウンド表示'], 'Beim Abspielen von Ton und Video': ['While audio or video is playing', '音声やビデオの再生中に表示'], 'RAHMEN': ['FRAME', 'フレーム'], 'SCOPE': ['SCOPE', 'スコープ'], 'BEIDES': ['BOTH', '両方'], 'Gemerkte Ordner': ['Pinned folders', 'ピン留めしたフォルダー'],
  // ebenen und datenstrom
  'NETZWERK': ['NETWORK', 'ネットワーク'], 'LOKAL': ['LOCAL', 'ローカル'], 'EBENE': ['LAYER', 'レイヤー'], 'RECHNER': ['HOSTS', 'ホスト'], 'ANTWORT': ['LATENCY', '応答'], 'OFFLINE': ['OFFLINE', 'オフライン'], 'Ebene wechseln (Strg+E)': ['Switch layer (Ctrl+E)', 'レイヤーを切り替え (Ctrl+E)'],
  'MAUSRAD': ['MOUSE WHEEL', 'マウスホイール'], 'Automatisch: das Rad zoomt, ein Touchpad verschiebt': ['Automatic: the wheel zooms, a touchpad pans', '自動: ホイールで拡大縮小、タッチパッドで移動'], 'AUTOMATISCH': ['AUTOMATIC', '自動'], 'ZOOMEN': ['ZOOM', '拡大縮小'], 'TAB {0}': ['TAB {0}', 'タブ {0}'],
  'EBENENWECHSEL': ['LAYER SWITCH', 'レイヤー切り替え'], 'Direkt eintauchen oder beide Ebenen im Stapel zeigen': ['Dive in directly or show both layers as a stack', '直接切り替えるか、両方のレイヤーを重ねて表示'], 'DIREKT': ['DIRECT', '直接'], 'STAPEL': ['STACK', 'スタック'], 'EBENE IM HINTERGRUND': ['LAYER IN THE BACKGROUND', '背景のレイヤー'], 'Die andere Ebene schimmert hinter den Ästen durch': ['The other layer shows faintly behind the branches', 'もう一方のレイヤーを枝の奥に薄く表示'], 'GROSS': ['LARGE', '大'], 'KLEIN': ['SMALL', '小'], 'HIER': ['HERE', '現在地'], '{0} ÄSTE': ['{0} BRANCHES', '枝 {0}'],
  'FARBFILTER': ['COLOUR FILTER', 'カラーフィルター'], 'Fotos und Videos mit leichtem Türkisstich, die Dateien bleiben, wie sie sind': ['A light teal tint for photos and videos, your files stay as they are', '写真と動画に淡い青緑の色味。ファイルは変わりません'], 'Farbfilter': ['Colour filter', 'カラーフィルター'], 'GLITCH': ['GLITCH', 'グリッチ'], 'Kurze Bildstörung ab und zu und beim Öffnen großer Ordner': ['A short picture glitch now and then and when opening large folders', 'ときどき、また大きなフォルダーを開くときに短い画面の乱れ'],
  'BEDIENTÖNE': ['INTERFACE SOUNDS', '操作音'], 'Leise Signale beim Öffnen, Wechseln und Überfahren': ['Quiet signals when opening, switching and hovering', '開く、切り替え、ポイント時の控えめな音'], 'LEISE': ['QUIET', '小さめ'], 'NORMAL': ['NORMAL', '標準'],
  'DATENSTROM': ['DATA STREAM', 'データストリーム'], 'Systemwerte und Ereignisse laufen im Hintergrund mit': ['System values and events run in the background', 'システム情報とイベントを背景に表示'], 'Kein Netzlaufwerk und kein Rechner gefunden.': ['No network drive or host found.', 'ネットワークドライブもホストも見つかりません。'], 'Dieser Rechner zeigt keine Freigaben.': ['This host shows no shares.', 'このホストに共有フォルダーはありません。'],
  // meldungen aus dem hauptprozess
  'dieser name geht unter windows nicht.': ['Windows does not allow this name.', 'この名前は Windows では使えません。'], 'es läuft schon ein kopiervorgang.': ['A copy is already running.', 'すでにコピーを実行中です。'], 'ein ordner passt nicht in sich selbst.': ['A folder cannot go into itself.', 'フォルダーをそれ自身の中には入れられません。'], 'verschieben geht nur innerhalb eines laufwerks.': ['Moving only works within one drive.', '移動は同じドライブ内でのみ可能です。'], 'den namen gibt es schon.': ['This name already exists.', 'その名前はすでに存在します。'],
  'dieser name geht nicht.': ['This name is not allowed.', 'この名前は使えません。'], 'zugriff verweigert.': ['Access denied.', 'アクセスが拒否されました。'],
  'windows verweigert den zugriff.': ['Windows denies access.', 'Windows がアクセスを拒否しました。'], 'das gibt es nicht mehr.': ['This no longer exists.', 'もう存在しません。'], 'die datei ist gerade in benutzung.': ['The file is in use.', 'ファイルは使用中です。'], 'das laufwerk ist voll.': ['The drive is full.', 'ドライブの空き容量がありません。'],
};
// unter linux heißen ein paar dinge anders: [deutsch, englisch, japanisch]
const LINUX = {
  'WIE WINDOWS': ['WIE SYSTEM', 'SAME AS SYSTEM', 'システムに合わせる'], 'EXPLORER': ['DATEIMANAGER', 'FILE MANAGER', 'ファイルマネージャー'],
  'Auf Lieder und Videos: hier abspielen oder mit dem Windows-Programm öffnen': ['Auf Lieder und Videos: hier abspielen oder mit dem Standardprogramm öffnen', 'On music and videos: play here or open in the default app', '音楽とビデオ：ここで再生、または既定のアプリで開く'],
};
let LANG = 'de', LOC = 'de-DE';
const missed = new Set(); // für den test: texte ohne übersetzung
function T(s, ...v) {
  if (!window.api?.win && LINUX[s]) return LINUX[s][{ de: 0, en: 1 }[LANG] ?? 2];
  const q = TEXTE[s]; if (!q) missed.add(s); if (LANG === 'de' && s === 'EIN ORDNER') return 'ORDNER'; // auf englisch und japanisch ist die einzahl ein eigenes wort
  if (q && LANG !== 'de') s = q[LANG === 'en' ? 0 : 1];
  return v.length ? s.replace(/\{(\d)\}/g, (_, i) => v[i]) : s;
}
function tongue(choice) { // WIE WINDOWS oder feste wahl
  const sys = navigator.language; LANG = { DEUTSCH: 'de', ENGLISH: 'en', '日本語': 'ja' }[choice] || (/^de/.test(sys) ? 'de' : /^ja/.test(sys) ? 'ja' : 'en');
  LOC = LANG === 'de' ? 'de-DE' : LANG === 'ja' ? 'ja-JP' : /^en/.test(sys) ? sys : 'en-GB'; document.documentElement.lang = LANG;
}

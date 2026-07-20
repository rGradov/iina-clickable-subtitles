/**
 * IINA Clickable Subtitles Plugin
 * Makes subtitles clickable for language learning with macOS Look Up integration
 */

const {
  console,
  core,
  event,
  menu,
  mpv,
  overlay,
  preferences,
  sidebar,
  standaloneWindow,
} = iina;

// Plugin state
let currentSubtitle = {
  text: "",
  start: 0,
  end: 0,
};

let overlayLoaded = false;

/** Curated macOS fonts suitable for subtitles / language learning */
const FONT_OPTIONS = [
  {
    id: "system",
    label: "System",
    css: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  {
    id: "helvetica",
    label: "Helvetica Neue",
    css: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  },
  {
    id: "arial",
    label: "Arial",
    css: "Arial, Helvetica, sans-serif",
  },
  {
    id: "georgia",
    label: "Georgia",
    css: 'Georgia, "Times New Roman", serif',
  },
  {
    id: "times",
    label: "Times New Roman",
    css: '"Times New Roman", Times, serif',
  },
  {
    id: "menlo",
    label: "Menlo",
    css: "Menlo, Monaco, monospace",
  },
  {
    id: "hiragino",
    label: "Hiragino Sans",
    css: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif',
  },
  {
    id: "pingfang",
    label: "PingFang SC",
    css: '"PingFang SC", "Hiragino Sans GB", sans-serif',
  },
  {
    id: "kohinoor",
    label: "Kohinoor Devanagari",
    css: '"Kohinoor Devanagari", "Devanagari Sangam MN", sans-serif',
  },
  {
    id: "noto-devanagari",
    label: "Noto Sans Devanagari",
    css: '"Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif',
  },
];

/** @type {{ fontScale: number, showBackground: boolean, fontId: string, bold: boolean, italic: boolean, underline: boolean }} */
let appearance = {
  fontScale: 1.0,
  showBackground: false,
  fontId: "system",
  bold: false,
  italic: false,
  underline: false,
};

/**
 * Initialize the plugin
 */
function init() {
  console.log("Clickable Subtitles Plugin: Starting...");

  loadAppearanceSettings();
  setupMenu();
  setupAppearanceMessaging();

  // Wait for window to load before setting up overlay / appearance views
  event.on("iina.window-loaded", () => {
    console.log("Clickable Subtitles Plugin: Window loaded");
    core.osd("Clickable Subtitles Plugin: Loaded");
    setupOverlay();
    setupSubtitleTracking();
    loadAppearanceViews();
  });

  console.log("Clickable Subtitles Plugin: Initialized");
}

/**
 * Load persisted appearance settings
 */
function loadAppearanceSettings() {
  try {
    const savedScale = preferences.get("fontScale");
    const savedBackground = preferences.get("showBackground");
    const savedFontId = preferences.get("fontId");
    const savedBold = preferences.get("bold");
    const savedItalic = preferences.get("italic");
    const savedUnderline = preferences.get("underline");

    appearance.fontScale = clamp(asNumber(savedScale, appearance.fontScale), 0.5, 2.0);
    appearance.showBackground = asBoolean(savedBackground, appearance.showBackground);
    if (typeof savedFontId === "string" && findFontOption(savedFontId)) {
      appearance.fontId = savedFontId;
    }
    appearance.bold = asBoolean(savedBold, appearance.bold);
    appearance.italic = asBoolean(savedItalic, appearance.italic);
    appearance.underline = asBoolean(savedUnderline, appearance.underline);

    console.log(
      `Clickable Subtitles Plugin: Appearance loaded (font=${appearance.fontId}, scale=${appearance.fontScale}, bold=${appearance.bold}, italic=${appearance.italic}, underline=${appearance.underline}, background=${appearance.showBackground})`
    );
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error loading preferences: ${error}`);
  }
}

/**
 * Persist appearance settings
 */
function saveAppearanceSettings() {
  try {
    preferences.set("fontScale", appearance.fontScale);
    preferences.set("showBackground", appearance.showBackground);
    preferences.set("fontId", appearance.fontId);
    preferences.set("bold", appearance.bold);
    preferences.set("italic", appearance.italic);
    preferences.set("underline", appearance.underline);
    preferences.sync();
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error saving preferences: ${error}`);
  }
}

/**
 * Look up a font option by id
 */
function findFontOption(fontId) {
  return FONT_OPTIONS.find((font) => font.id === fontId) || null;
}

/**
 * Resolve CSS font-family for the current selection
 */
function currentFontCss() {
  const option = findFontOption(appearance.fontId);
  return option ? option.css : FONT_OPTIONS[0].css;
}

/**
 * Plugin menu: open appearance sidebar + quick toggles
 */
function setupMenu() {
  menu.addItem(
    menu.item("Subtitle Appearance…", () => {
      openAppearanceWindow();
    })
  );

  const scaleMenu = menu.item("Font Size Scale");
  const scales = [
    { label: "75%", value: 0.75 },
    { label: "100%", value: 1.0 },
    { label: "125%", value: 1.25 },
    { label: "150%", value: 1.5 },
    { label: "200%", value: 2.0 },
  ];

  scales.forEach(({ label, value }) => {
    scaleMenu.addSubMenuItem(
      menu.item(
        label,
        () => {
          setFontScale(value, { rebuildMenu: true });
        },
        { selected: Math.abs(appearance.fontScale - value) < 0.001 }
      )
    );
  });
  menu.addItem(scaleMenu);

  const fontMenu = menu.item("Subtitle Font");
  FONT_OPTIONS.forEach((font) => {
    fontMenu.addSubMenuItem(
      menu.item(
        font.label,
        () => {
          setFontId(font.id, { rebuildMenu: true });
        },
        { selected: appearance.fontId === font.id }
      )
    );
  });
  menu.addItem(fontMenu);

  const styleMenu = menu.item("Font Style");
  styleMenu.addSubMenuItem(
    menu.item(
      "Bold",
      () => {
        setFontStyle({ bold: !appearance.bold }, { rebuildMenu: true });
      },
      { selected: appearance.bold }
    )
  );
  styleMenu.addSubMenuItem(
    menu.item(
      "Italic",
      () => {
        setFontStyle({ italic: !appearance.italic }, { rebuildMenu: true });
      },
      { selected: appearance.italic }
    )
  );
  styleMenu.addSubMenuItem(
    menu.item(
      "Underline",
      () => {
        setFontStyle({ underline: !appearance.underline }, { rebuildMenu: true });
      },
      { selected: appearance.underline }
    )
  );
  menu.addItem(styleMenu);

  menu.addItem(
    menu.item(
      "Show Subtitle Background",
      () => {
        setShowBackground(!appearance.showBackground, { rebuildMenu: true });
      },
      { selected: appearance.showBackground }
    )
  );
}

/**
 * Rebuild menu so checkmarks stay in sync after changes
 */
function rebuildMenu() {
  menu.removeAllItems();
  setupMenu();
  menu.forceUpdate();
}

/**
 * Register message handlers for appearance UI (sidebar + standalone window)
 */
function setupAppearanceMessaging() {
  const handlers = [
    [
      "request-settings",
      () => {
        console.log("Clickable Subtitles Plugin: UI requested settings");
        postSettingsToUI();
      },
    ],
    [
      "set-font-scale",
      (data) => {
        if (!data || data.scale === undefined) {
          return;
        }
        setFontScale(asNumber(data.scale, appearance.fontScale), {
          rebuildMenu: true,
          skipUiPost: true,
        });
      },
    ],
    [
      "set-background",
      (data) => {
        if (!data || data.show === undefined) {
          return;
        }
        setShowBackground(asBoolean(data.show, appearance.showBackground), {
          rebuildMenu: true,
          skipUiPost: true,
        });
      },
    ],
    [
      "set-font",
      (data) => {
        if (!data || typeof data.fontId !== "string") {
          return;
        }
        setFontId(data.fontId, { rebuildMenu: true, skipUiPost: true });
      },
    ],
    [
      "set-font-style",
      (data) => {
        if (!data || typeof data !== "object") {
          return;
        }
        setFontStyle(data, { rebuildMenu: true, skipUiPost: true });
      },
    ],
    [
      "apply-settings",
      (data) => {
        console.log(
          `Clickable Subtitles Plugin: apply-settings received: ${JSON.stringify(data || {})}`
        );
        applyAllAppearance(data || {});
      },
    ],
  ];

  handlers.forEach(([name, callback]) => {
    try {
      sidebar.onMessage(name, callback);
    } catch (error) {
      console.log(`Clickable Subtitles Plugin: sidebar.onMessage(${name}) failed: ${error}`);
    }
    try {
      standaloneWindow.onMessage(name, callback);
    } catch (error) {
      console.log(`Clickable Subtitles Plugin: standaloneWindow.onMessage(${name}) failed: ${error}`);
    }
  });
}

/**
 * Load HTML into sidebar (and prepare standalone window props)
 */
function loadAppearanceViews() {
  try {
    sidebar.loadFile("sidebar.html");
    console.log("Clickable Subtitles Plugin: Sidebar HTML loaded");
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error loading sidebar HTML: ${error}`);
  }

  try {
    standaloneWindow.setProperty({
      title: "Subtitle Appearance",
      resizable: true,
      hudWindow: true,
    });
    standaloneWindow.setFrame(400, 580);
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error configuring appearance window: ${error}`);
  }
}

/**
 * Open the standalone appearance window with a fresh HTML load
 */
function openAppearanceWindow() {
  try {
    standaloneWindow.setProperty({
      title: "Subtitle Appearance",
      resizable: true,
      hudWindow: true,
    });
    standaloneWindow.setFrame(400, 580);
    standaloneWindow.loadFile("sidebar.html");
    standaloneWindow.open();
    // Page will request settings; also push shortly after open as a fallback
    setTimeout(() => {
      postSettingsToUI();
    }, 150);
    console.log("Clickable Subtitles Plugin: Appearance window opened");
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error opening appearance window: ${error}`);
    try {
      sidebar.loadFile("sidebar.html");
      sidebar.show();
      setTimeout(() => {
        postSettingsToUI();
      }, 150);
    } catch (sidebarError) {
      console.log(`Clickable Subtitles Plugin: Sidebar fallback failed: ${sidebarError}`);
      core.osd("Could not open Subtitle Appearance UI");
    }
  }
}

/**
 * Push current settings into appearance UIs
 */
function postSettingsToUI() {
  const payload = {
    fontScale: appearance.fontScale,
    showBackground: appearance.showBackground,
    fontId: appearance.fontId,
    bold: appearance.bold,
    italic: appearance.italic,
    underline: appearance.underline,
    fonts: FONT_OPTIONS.map(({ id, label }) => ({ id, label })),
  };

  try {
    sidebar.postMessage("settings", payload);
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error posting to sidebar: ${error}`);
  }

  try {
    standaloneWindow.postMessage("settings", payload);
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error posting to window: ${error}`);
  }
}

/**
 * Coerce preference / message values into usable JS types
 */
function asBoolean(value, fallback) {
  if (typeof value === "boolean") {
    return value;
  }
  if (value === 1 || value === "1" || value === "true") {
    return true;
  }
  if (value === 0 || value === "0" || value === "false") {
    return false;
  }
  return fallback;
}

function asNumber(value, fallback) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Apply a full appearance payload from the UI Apply button.
 * Always writes every recognized field, rebuilds the Plugin menu
 * (so checkmarks like "Show Subtitle Background" match), and
 * refreshes the overlay content+CSS so the video subtitles update.
 */
function applyAllAppearance(rawData) {
  const data = rawData && typeof rawData === "object" ? rawData : {};
  const prev = {
    fontScale: appearance.fontScale,
    showBackground: appearance.showBackground,
    fontId: appearance.fontId,
    bold: appearance.bold,
    italic: appearance.italic,
    underline: appearance.underline,
  };

  if ("fontScale" in data) {
    appearance.fontScale = clamp(asNumber(data.fontScale, appearance.fontScale), 0.5, 2.0);
  }
  if ("fontId" in data && typeof data.fontId === "string" && findFontOption(data.fontId)) {
    appearance.fontId = data.fontId;
  }
  if ("bold" in data) {
    appearance.bold = asBoolean(data.bold, appearance.bold);
  }
  if ("italic" in data) {
    appearance.italic = asBoolean(data.italic, appearance.italic);
  }
  if ("underline" in data) {
    appearance.underline = asBoolean(data.underline, appearance.underline);
  }
  if ("showBackground" in data) {
    appearance.showBackground = asBoolean(data.showBackground, appearance.showBackground);
  }

  const changed =
    Math.abs(prev.fontScale - appearance.fontScale) > 0.001 ||
    prev.showBackground !== appearance.showBackground ||
    prev.fontId !== appearance.fontId ||
    prev.bold !== appearance.bold ||
    prev.italic !== appearance.italic ||
    prev.underline !== appearance.underline;

  console.log(
    `Clickable Subtitles Plugin: Apply appearance (changed=${changed}, font=${appearance.fontId}, scale=${appearance.fontScale}, bold=${appearance.bold}, italic=${appearance.italic}, underline=${appearance.underline}, background=${appearance.showBackground})`
  );

  saveAppearanceSettings();
  // Rebuild menu so Plugin → Show Subtitle Background / Font Style checkmarks match Apply
  rebuildMenu();
  // Force overlay content+style refresh (setStyle alone is not enough while setContent polls)
  refreshOverlay();
  postSettingsToUI();

  const fontLabel = (findFontOption(appearance.fontId) || {}).label || appearance.fontId;
  const summary = [
    fontLabel,
    `${Math.round(appearance.fontScale * 100)}%`,
    appearance.showBackground ? "BG on" : "BG off",
  ].join(", ");
  core.osd(changed ? `Applied: ${summary}` : `Unchanged: ${summary}`);

  const result = {
    ok: true,
    changed: changed,
    appearance: {
      fontScale: appearance.fontScale,
      showBackground: appearance.showBackground,
      fontId: appearance.fontId,
      bold: appearance.bold,
      italic: appearance.italic,
      underline: appearance.underline,
    },
  };
  try {
    sidebar.postMessage("apply-result", result);
  } catch (error) {
    // ignore
  }
  try {
    standaloneWindow.postMessage("apply-result", result);
  } catch (error) {
    // ignore
  }
}

/**
 * Update font size scale and refresh overlay styles
 */
function setFontScale(scale, options = {}) {
  appearance.fontScale = clamp(asNumber(scale, appearance.fontScale), 0.5, 2.0);
  saveAppearanceSettings();
  refreshOverlay();
  core.osd(`Subtitle scale: ${Math.round(appearance.fontScale * 100)}%`);

  if (!options.skipUiPost) {
    postSettingsToUI();
  }
  if (options.rebuildMenu) {
    rebuildMenu();
  }
}

/**
 * Toggle or set subtitle background
 */
function setShowBackground(show, options = {}) {
  appearance.showBackground = asBoolean(show, !appearance.showBackground);
  saveAppearanceSettings();
  refreshOverlay();
  core.osd(
    appearance.showBackground
      ? "Subtitle background: On"
      : "Subtitle background: Off"
  );

  if (!options.skipUiPost) {
    postSettingsToUI();
  }
  if (options.rebuildMenu) {
    rebuildMenu();
  }
}

/**
 * Update subtitle font family
 */
function setFontId(fontId, options = {}) {
  if (!findFontOption(fontId)) {
    console.log(`Clickable Subtitles Plugin: Unknown font id "${fontId}"`);
    return;
  }

  appearance.fontId = fontId;
  saveAppearanceSettings();
  refreshOverlay();

  const option = findFontOption(fontId);
  core.osd(`Subtitle font: ${option.label}`);

  if (!options.skipUiPost) {
    postSettingsToUI();
  }
  if (options.rebuildMenu) {
    rebuildMenu();
  }
}

/**
 * Update bold / italic / underline style flags
 */
function setFontStyle(styles, options = {}) {
  let changed = false;

  if ("bold" in styles) {
    const next = asBoolean(styles.bold, appearance.bold);
    if (next !== appearance.bold) {
      appearance.bold = next;
      changed = true;
    }
  }
  if ("italic" in styles) {
    const next = asBoolean(styles.italic, appearance.italic);
    if (next !== appearance.italic) {
      appearance.italic = next;
      changed = true;
    }
  }
  if ("underline" in styles) {
    const next = asBoolean(styles.underline, appearance.underline);
    if (next !== appearance.underline) {
      appearance.underline = next;
      changed = true;
    }
  }

  if (!changed) {
    return;
  }

  saveAppearanceSettings();
  refreshOverlay();

  const parts = [];
  if (appearance.bold) parts.push("Bold");
  if (appearance.italic) parts.push("Italic");
  if (appearance.underline) parts.push("Underline");
  core.osd(`Subtitle style: ${parts.length ? parts.join(" + ") : "Regular"}`);

  if (!options.skipUiPost) {
    postSettingsToUI();
  }
  if (options.rebuildMenu) {
    rebuildMenu();
  }
}

/**
 * Build CSS for the subtitle overlay using current appearance settings
 */
function buildOverlayStyle() {
  const scale = appearance.fontScale;
  const fontFamily = currentFontCss();
  const fontWeight = appearance.bold ? "700" : "normal";
  const fontStyle = appearance.italic ? "italic" : "normal";
  const textDecoration = appearance.underline ? "underline" : "none";
  const background = appearance.showBackground
    ? "background: rgba(0, 0, 0, 0.65); border-radius: 6px;"
    : "background: transparent;";

  return `
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      width: 100%;
      height: 100vh;
      overflow: hidden;
      background: transparent;
      font-family: ${fontFamily};
    }

    #subtitle-container {
      position: absolute;
      bottom: 10%;
      left: 0;
      right: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      pointer-events: none;
    }

    #subtitle-text {
      font-family: ${fontFamily};
      font-size: calc(5vh * ${scale});
      font-weight: ${fontWeight};
      font-style: ${fontStyle};
      text-decoration: ${textDecoration};
      color: white;
      text-align: center;
      padding: 8px 16px;
      max-width: 90%;
      line-height: 1.3;
      -webkit-text-stroke: 0.7px rgba(0, 0, 0, 0.85);
      text-shadow: 1px 1px 3px rgba(0, 0, 0, 0.75);
      user-select: text;
      -webkit-user-select: text;
      cursor: text;
      pointer-events: auto;
      transition: opacity 0.2s ease-in-out, background 0.15s ease-in-out;
      ${background}
    }

    /* Medium-small windows: increase font, reduce stroke */
    @media (max-height: 600px) {
      #subtitle-text {
        font-size: calc(6vh * ${scale});
        -webkit-text-stroke: 0.7px rgba(0, 0, 0, 0.85);
        text-shadow: 1px 1px 3px rgba(0, 0, 0, 0.75);
      }
    }

    /* Small windows: increase font more, lighter stroke */
    @media (max-height: 400px) {
      #subtitle-text {
        font-size: calc(7vh * ${scale});
        -webkit-text-stroke: 0.5px rgba(0, 0, 0, 0.8);
        text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.7);
      }
    }

    #subtitle-text:empty {
      display: none;
    }
  `;
}

/**
 * Apply current appearance CSS to the overlay
 */
function applyOverlayStyle() {
  if (!overlayLoaded) {
    return;
  }

  try {
    overlay.setStyle(buildOverlayStyle());
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error applying style: ${error}`);
  }
}

/**
 * Inline style string baked into subtitle HTML so appearance survives setContent polls
 */
function buildSubtitleInlineStyle() {
  const scale = appearance.fontScale;
  const fontFamily = currentFontCss();
  const fontWeight = appearance.bold ? "700" : "normal";
  const fontStyle = appearance.italic ? "italic" : "normal";
  const textDecoration = appearance.underline ? "underline" : "none";
  const background = appearance.showBackground
    ? "background: rgba(0, 0, 0, 0.65); border-radius: 6px;"
    : "background: transparent;";

  return [
    `font-family: ${fontFamily}`,
    `font-size: calc(5vh * ${scale})`,
    `font-weight: ${fontWeight}`,
    `font-style: ${fontStyle}`,
    `text-decoration: ${textDecoration}`,
    "color: white",
    "text-align: center",
    "padding: 8px 16px",
    "max-width: 90%",
    "line-height: 1.3",
    "-webkit-text-stroke: 0.7px rgba(0, 0, 0, 0.85)",
    "text-shadow: 1px 1px 3px rgba(0, 0, 0, 0.75)",
    "user-select: text",
    "-webkit-user-select: text",
    "cursor: text",
    "pointer-events: auto",
    background.replace(/;$/, ""),
  ].join("; ");
}

/**
 * Re-apply CSS + rewrite subtitle HTML with current appearance
 */
function refreshOverlay() {
  if (!overlayLoaded) {
    return;
  }
  applyOverlayStyle();
  sendSubtitleToOverlay();
}

/**
 * Set up overlay for clickable subtitles
 */
function setupOverlay() {
  console.log("Clickable Subtitles Plugin: Setting up overlay");

  try {
    // Use simpleMode since loadFile JavaScript doesn't execute
    overlay.simpleMode();
    console.log("Clickable Subtitles Plugin: Using simpleMode");

    overlay.setStyle(buildOverlayStyle());

    // Set up initial content
    overlay.setContent(buildSubtitleContentHTML());

    console.log("Clickable Subtitles Plugin: Style and content set");

    // Enable clickable mode for text selection
    overlay.setClickable(true);
    console.log("Clickable Subtitles Plugin: Clickable mode enabled");

    // Show the overlay
    overlay.show();
    console.log("Clickable Subtitles Plugin: Overlay shown");

    overlayLoaded = true;

    // Hide native IINA subtitles since we're showing them in the overlay
    try {
      mpv.set("sub-visibility", false);
      console.log("Clickable Subtitles Plugin: Native subtitles hidden");
    } catch (error) {
      console.log(`Clickable Subtitles Plugin: Error hiding native subtitles: ${error}`);
    }

    core.osd("Clickable Subtitles: Ready!");

  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error setting up overlay: ${error}`);
    core.osd(`Overlay Error: ${error}`);
  }
}

/**
 * Set up subtitle tracking
 */
function setupSubtitleTracking() {
  console.log("Clickable Subtitles Plugin: Setting up subtitle tracking");

  // Listen for file loaded events
  event.on("iina.file-loaded", () => {
    console.log("Clickable Subtitles Plugin: File loaded");
    core.osd("Clickable Subtitles: File loaded, checking subtitles...");
    checkSubtitleTracks();
  });

  // Try multiple approaches to detect subtitle changes

  // Approach 1: Event listener (might not work for sub-text)
  event.on("mpv.sub-text.changed", () => {
    console.log("Clickable Subtitles Plugin: sub-text.changed event fired");
    updateSubtitleData();
  });

  // Approach 2: Poll subtitle text periodically
  setInterval(() => {
    updateSubtitleData();
  }, 100); // Check every 100ms

  // Also check on subtitle track changes
  event.on("mpv.sid.changed", () => {
    console.log("Clickable Subtitles Plugin: Subtitle track changed");
    checkSubtitleTracks();
    updateSubtitleData();
  });

  console.log("Clickable Subtitles Plugin: Event listeners registered + polling started");
}

/**
 * Check available subtitle tracks
 */
function checkSubtitleTracks() {
  try {
    const tracks = core.subtitle.tracks;
    console.log(`Clickable Subtitles Plugin: Found ${tracks.length} subtitle tracks`);

    tracks.forEach((track, index) => {
      console.log(`  Track ${index}: ${track.formattedTitle} (lang: ${track.lang || 'unknown'})`);
    });

    // Check if subtitles are visible
    const subVisible = mpv.getFlag("sub-visibility");
    console.log(`Clickable Subtitles Plugin: Subtitles visible: ${subVisible}`);

  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error checking subtitle tracks: ${error}`);
  }
}

/**
 * Update current subtitle data from mpv
 */
function updateSubtitleData() {
  try {
    // Get current subtitle text
    const subText = mpv.getString("sub-text");

    // Only process if subtitle text has changed
    if (subText === currentSubtitle.text) {
      return;
    }

    // Get subtitle timing
    const subStart = mpv.getNumber("sub-start");
    const subEnd = mpv.getNumber("sub-end");

    // Update state
    currentSubtitle = {
      text: subText,
      start: subStart,
      end: subEnd,
    };

    // Log subtitle data for debugging
    if (subText && subText.trim().length > 0) {
      console.log(`Clickable Subtitles Plugin: Subtitle update`);
      console.log(`  Text: "${subText}"`);
      console.log(`  Start: ${subStart.toFixed(3)}s`);
      console.log(`  End: ${subEnd.toFixed(3)}s`);
      console.log(`  Duration: ${(subEnd - subStart).toFixed(3)}s`);
    }

    // Send subtitle data to overlay
    sendSubtitleToOverlay();

  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error updating subtitle data: ${error}`);
  }
}

/**
 * Build overlay HTML for the current subtitle + appearance
 */
function buildSubtitleContentHTML() {
  const text =
    currentSubtitle.text && currentSubtitle.text.trim().length > 0
      ? escapeHTML(currentSubtitle.text)
      : "";
  const inlineStyle = buildSubtitleInlineStyle();

  return `<div id="subtitle-container">
           <div id="subtitle-text" data-clickable style='${inlineStyle}'>${text}</div>
         </div>`;
}

/**
 * Send current subtitle to overlay
 */
function sendSubtitleToOverlay() {
  if (!overlayLoaded) {
    // Overlay not ready yet
    return;
  }

  try {
    // Bake appearance into HTML so setContent polls keep the latest style
    overlay.setContent(buildSubtitleContentHTML());
    // Keep stylesheet in sync for responsive @media rules
    overlay.setStyle(buildOverlayStyle());
  } catch (error) {
    console.log(`Clickable Subtitles Plugin: Error sending subtitle to overlay: ${error}`);
  }
}

/**
 * Escape HTML to prevent injection
 */
function escapeHTML(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Clamp a number into [min, max]
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Get current subtitle data (for external access)
 */
function getCurrentSubtitle() {
  return currentSubtitle;
}

// Start the plugin
init();

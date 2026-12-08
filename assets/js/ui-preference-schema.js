/* Shared safe schema for the owner customizer, public site, and Cloudflare Pages API.
   Values are data only; user-saved preferences never supply CSS selectors or code. */
(function (global) {
  "use strict";

  const baseDefaults = {
    accentColor: "#ff1717", density: "comfortable", sidebarTransparent: false,
    sidebarFeature: "hidden", siteName: "DRM– Premium. </>", logoPresentation: "full",
    brandAccent: "#ff1717", headerStyle: "fixed", showCategoryTabs: true,
    stickyNavigation: true, menuAlignment: "center", libraryView: "poster-grid",
    showReleaseYear: true, showQualityBadges: true, defaultSorting: "recent",
    posterShape: "rounded", hoverAnimation: true, showRatingBadge: true,
    cardInformation: "full", playerTheme: "cinematic", autohideControls: true,
    showTimeline: true, controlSize: "default", fontFamily: "system",
    textScale: "default", headingWeight: "semibold"
  };

  const baseEnums = {
    density: ["comfortable", "compact", "spacious"],
    sidebarFeature: ["recent-movies", "quick-access", "recently-viewed", "hidden"],
    logoPresentation: ["full", "compact", "plain"],
    headerStyle: ["floating", "fixed", "minimal"],
    menuAlignment: ["left", "center", "right"],
    libraryView: ["poster-grid", "wide-cards", "list"],
    defaultSorting: ["recent", "release-year", "title-asc", "rating-desc"],
    posterShape: ["square", "rounded", "pill"],
    cardInformation: ["full", "title-year", "title-only"],
    playerTheme: ["cinematic", "minimal", "high-contrast"],
    controlSize: ["small", "default", "large"],
    fontFamily: ["inter", "system", "roboto", "manrope"],
    textScale: ["small", "default", "large"],
    headingWeight: ["semibold", "medium", "bold"]
  };
  const baseBooleans = ["sidebarTransparent", "showCategoryTabs", "stickyNavigation", "showReleaseYear", "showQualityBadges", "hoverAnimation", "showRatingBadge", "autohideControls", "showTimeline"];
  const baseColors = ["accentColor", "brandAccent"];

  const groups = [
    { id: "palette", title: "Color grading", eyebrow: "01 · COLOR", description: "Fine-tune surfaces, text, navigation, cards, and supporting colors across the public website.", controls: [
      ["siteCanvas", "Website canvas", "Main page background surface.", "color", "#0D0D0D"],
      ["siteSurface", "Primary surface", "Large content-area surface and containers.", "color", "#17191f"],
      ["raisedSurface", "Elevated surface", "Raised cards, popovers, and secondary panels.", "color", "#20232b"],
      ["primaryText", "Primary text", "Main high-priority text color.", "color", "#f4f4f6"],
      ["secondaryText", "Secondary text", "Descriptions and supporting text.", "color", "#a5a7b0"],
      ["subtleBorder", "Subtle borders", "Hairlines and card outlines.", "color", "#343741"],
      ["accentHover", "Accent hover", "Hover-state tint for interactive accents.", "color", "#ff5151"],
      ["accentGlow", "Accent glow", "Soft accent halo used on focus and active controls.", "color", "#ff1717"],
      ["headerSurface", "Header surface", "Header bar background color.", "color", "#111318"],
      ["headerText", "Header text", "Brand and header control foreground.", "color", "#f4f4f6"],
      ["sidebarSurface", "Sidebar surface", "Navigation drawer surface.", "color", "#15171d"],
      ["categorySurface", "Category surface", "Inactive category-chip background.", "color", "#1b1d24"],
      ["categoryActiveSurface", "Active category", "Selected category-chip background.", "color", "#351b20"],
      ["categoryActiveText", "Active category text", "Selected category-chip text color.", "color", "#ffffff"],
      ["cardSurface", "Movie-card surface", "Card body background.", "color", "#17191f"],
      ["cardText", "Movie-card text", "Movie title and card foreground.", "color", "#f2f2f4"],
      ["badgeSurface", "Badge surface", "Quality and metadata badge background.", "color", "#282b34"],
      ["badgeText", "Badge text", "Quality and metadata badge foreground.", "color", "#f4f4f6"],
      ["searchSurface", "Search surface", "Search field background color.", "color", "#17191f"],
      ["footerSurface", "Footer surface", "Footer and lower-page panel background.", "color", "#111318"]
    ]},
    { id: "geometry", title: "Layout & geometry", eyebrow: "02 · LAYOUT", description: "Set the rhythm and proportions of the shared page shell and movie browsing surfaces.", controls: [
      ["contentWidth", "Content maximum width", "Maximum width of the main page content.", "range", 1440, 960, 1920, 16, "px"],
      ["pageGutter", "Page side gutter", "Horizontal breathing room around content.", "range", 28, 8, 72, 2, "px"],
      ["headerHeight", "Minimum header height", "Height of the main navigation header.", "range", 72, 52, 112, 2, "px"],
      ["headerPadding", "Header side padding", "Horizontal padding inside the header.", "range", 24, 8, 64, 2, "px"],
      ["sectionGap", "Section spacing", "Vertical distance between content sections.", "range", 32, 8, 72, 2, "px"],
      ["sectionTitleSpace", "Title-to-content spacing", "Space between section titles and their content.", "range", 16, 4, 40, 2, "px"],
      ["gridGap", "Movie grid gap", "Distance between movie cards.", "range", 18, 4, 40, 2, "px"],
      ["cardMinWidth", "Minimum card width", "Minimum movie-card width before the grid wraps.", "range", 190, 128, 360, 2, "px"],
      ["cardRadius", "Card corner radius", "Corner rounding for movie cards and poster frames.", "range", 12, 0, 36, 1, "px"],
      ["cardBorderWidth", "Card border width", "Outline thickness around movie cards.", "range", 1, 0, 4, 1, "px"],
      ["buttonHeight", "Minimum button height", "Default height for site buttons.", "range", 42, 32, 64, 2, "px"],
      ["buttonRadius", "Button corner radius", "Rounding for buttons and action controls.", "range", 12, 0, 30, 1, "px"],
      ["inputHeight", "Minimum input height", "Default height for inputs and search fields.", "range", 44, 34, 64, 2, "px"],
      ["inputRadius", "Input corner radius", "Rounding for form fields.", "range", 12, 0, 28, 1, "px"],
      ["categoryGap", "Category spacing", "Space between category tabs.", "range", 10, 2, 28, 1, "px"],
      ["categoryPillPadding", "Category horizontal padding", "Horizontal padding inside category controls.", "range", 14, 6, 26, 1, "px"],
      ["sidebarWidth", "Navigation drawer width", "Width of the shared site navigation drawer.", "range", 300, 230, 440, 5, "px"],
      ["dialogRadius", "Dialog corner radius", "Corner rounding for website dialogs and popovers.", "range", 18, 0, 36, 1, "px"],
      ["posterRatio", "Poster aspect ratio", "Default follows each poster's own ratio. Pick another ratio to force it; returning to Portrait 2:3 restores own-ratio.", "select", "2/3", [["2/3", "Portrait 2:3"], ["3/4", "Portrait 3:4"], ["1/1", "Square 1:1"], ["16/9", "Widescreen 16:9"]]],
      ["contentPaddingTop", "Content top spacing", "Space above the first page section.", "range", 22, 0, 64, 2, "px"],
      ["headerVerticalPadding", "Header top/bottom inset", "Adjust top and bottom breathing room inside the main header.", "range", 16, 0, 32, 2, "px"],
      ["navItemPaddingInline", "Navigation left/right inset", "Set horizontal padding for navigation links and menu items.", "range", 12, 4, 24, 2, "px"],
      ["navItemPaddingBlock", "Navigation top/bottom inset", "Set vertical padding for navigation links and menu items.", "range", 8, 2, 18, 2, "px"],
      ["navItemGap", "Navigation icon-to-label gap", "Space between menu icons and their labels.", "range", 8, 0, 24, 2, "px"],
      ["navItemMinHeight", "Minimum navigation item height", "Minimum height for each menu item and touch target.", "range", 44, 32, 64, 2, "px"],
      ["categoryBarPaddingInline", "Category bar left/right inset", "Horizontal breathing room around the category strip.", "range", 12, 0, 40, 2, "px"],
      ["categoryBarPaddingBlock", "Category bar top/bottom inset", "Vertical padding inside the category strip.", "range", 8, 0, 24, 2, "px"],
      ["categoryRowGap", "Wrapped category row gap", "Vertical distance when category chips wrap onto another row.", "range", 8, 0, 24, 2, "px"],
      ["categoryBarMarginTop", "Category bar top spacing", "Distance above the category strip.", "range", 16, 0, 48, 2, "px"],
      ["categoryBarMarginBottom", "Category bar bottom spacing", "Distance below the category strip.", "range", 16, 0, 48, 2, "px"],
      ["sectionPaddingInline", "Section left/right inset", "Horizontal inner spacing for movie and resource sections.", "range", 0, 0, 48, 2, "px"],
      ["sectionPaddingTop", "Section top padding", "Space inside the top edge of content sections.", "range", 8, 0, 48, 2, "px"],
      ["sectionPaddingBottom", "Section bottom padding", "Space inside the bottom edge of content sections.", "range", 8, 0, 48, 2, "px"],
      ["sectionTitleMarginTop", "Section title top spacing", "Space above section and row titles.", "range", 0, 0, 24, 2, "px"],
      ["sectionTitleMarginBottom", "Section title bottom spacing", "Space between a section title and its cards.", "range", 12, 0, 48, 2, "px"],
      ["sectionContentGap", "Section content gap", "Vertical rhythm between stacked content blocks in a section.", "range", 18, 6, 48, 2, "px"],
      ["pageTitleMarginBottom", "Page-title bottom spacing", "Distance between a page heading and the content below it.", "range", 24, 8, 56, 2, "px"],
      ["fieldColumnGap", "Form label/control gap", "Horizontal space between form labels and their fields.", "range", 16, 4, 40, 2, "px"],
      ["fieldInputPaddingInline", "Field left/right inset", "Horizontal padding inside search, signup, and other text fields.", "range", 12, 4, 28, 2, "px"],
      ["fieldInputPaddingBlock", "Field top/bottom inset", "Vertical padding inside search, signup, and other text fields.", "range", 10, 2, 22, 2, "px"]
    ]},
    { id: "type", title: "Typography & readability", eyebrow: "03 · TYPE", description: "Tune hierarchy, legibility, tracking, and text density across page content.", controls: [
      ["bodyFontSize", "Body text size", "Base text size for website content.", "range", 16, 13, 20, 1, "px"],
      ["headingScale", "Heading scale", "Multiplier for primary page headings.", "range", 100, 80, 140, 2, "%"],
      ["sectionTitleSize", "Section title size", "Size of movie-row and content-section titles.", "range", 25, 16, 40, 1, "px"],
      ["cardTitleSize", "Movie title size", "Size of titles shown on movie cards.", "range", 15, 11, 24, 1, "px"],
      ["metadataSize", "Metadata size", "Size of year, language, and quality metadata.", "range", 12, 9, 17, 1, "px"],
      ["navTextSize", "Navigation text size", "Size of primary navigation labels.", "range", 14, 11, 19, 1, "px"],
      ["buttonTextSize", "Button text size", "Text size inside buttons.", "range", 14, 11, 19, 1, "px"],
      ["searchTextSize", "Search text size", "Text size inside search fields.", "range", 15, 12, 20, 1, "px"],
      ["bodyLineHeight", "Body line height", "Line spacing for paragraphs and long descriptions.", "range", 155, 120, 200, 5, "%"],
      ["headingLineHeight", "Heading line height", "Vertical rhythm for large headings.", "range", 112, 95, 145, 1, "%"],
      ["headingWeightCustom", "Heading weight", "Weight for page and section headings. Bold is the site default; pick another weight to change it.", "select", "700", [["500", "Medium"], ["600", "Semibold"], ["700", "Bold"], ["800", "Extra bold"]]],
      ["bodyWeight", "Body weight", "Default weight for supporting text.", "select", "400", [["400", "Regular"], ["500", "Medium"], ["600", "Semibold"]]],
      ["cardTitleWeight", "Movie-title weight", "Weight for movie names in cards.", "select", "600", [["400", "Regular"], ["500", "Medium"], ["600", "Semibold"], ["700", "Bold"]]],
      ["letterSpacing", "Body letter spacing", "Tracking adjustment for general text.", "range", 0, -60, 120, 1, "milli-em"],
      ["headingTracking", "Heading tracking", "Letter spacing for prominent headings.", "range", -2, -80, 40, 1, "milli-em"],
      ["titleLineClamp", "Movie title lines", "Maximum lines before movie titles are clamped.", "select", "2", [["1", "1 line"], ["2", "2 lines"], ["3", "3 lines"], ["4", "4 lines"]]],
      ["metadataLineClamp", "Metadata lines", "Maximum lines for supporting card metadata.", "select", "1", [["1", "1 line"], ["2", "2 lines"]]],
      ["subtitleOpacity", "Supporting text opacity", "Opacity of descriptions and secondary copy.", "range", 74, 35, 100, 1, "%"],
      ["uppercaseHeadings", "Uppercase section headings", "Use a restrained uppercase treatment on section headings.", "toggle", false],
      ["tabularNumbers", "Tabular numerals", "Align ratings, years, and numeric counters consistently.", "toggle", true]
    ]},
    { id: "browse", title: "Navigation & movie cards", eyebrow: "04 · BROWSE", description: "Control wayfinding details and the way visitors scan movie collections.", controls: [
      ["navGap", "Primary navigation gap", "Space between primary header links.", "range", 22, 4, 48, 2, "px"],
      ["logoScale", "Brand wordmark scale", "Scale the website wordmark without changing its text.", "range", 100, 75, 140, 5, "%"],
      ["navActiveIndicator", "Active navigation indicator", "Visual language for the current navigation item.", "select", "underline", [["underline", "Underline"], ["pill", "Pill surface"], ["edge", "Edge marker"], ["glow", "Soft glow"]]],
      ["navHoverStyle", "Navigation hover style", "Pointer-hover treatment for navigation links.", "select", "underline", [["underline", "Underline"], ["surface", "Soft surface"], ["lift", "Subtle lift"], ["none", "No animation"]]],
      ["categoryHeight", "Minimum category control height", "Height of category chips and tabs.", "range", 42, 32, 58, 2, "px"],
      ["mobileMenuWidth", "Mobile menu width", "Drawer width on mobile screens.", "range", 310, 240, 440, 5, "px"],
      ["searchMaxWidth", "Search maximum width", "Maximum width of the global search field.", "range", 360, 220, 680, 10, "px"],
      ["searchRadius", "Search corner radius", "Roundness of the global search field.", "range", 24, 0, 40, 1, "px"],
      ["headerShadow", "Header shadow strength", "Strength of the header separation shadow.", "range", 18, 0, 60, 2, "%"],
      ["cardImageFit", "Poster image fit", "How poster artwork fits its frame.", "select", "cover", [["cover", "Fill frame"], ["contain", "Show full image"]]],
      ["cardHoverLift", "Card hover lift", "Vertical lift when a visitor hovers over a movie card.", "range", 4, 0, 18, 1, "px"],
      ["cardHoverScale", "Card hover scale", "Scale amount on card hover.", "range", 102, 100, 110, 1, "%"],
      ["cardShadowStrength", "Card shadow strength", "Depth of the movie-card shadow.", "range", 28, 0, 70, 2, "%"],
      ["cardOverlayStrength", "Poster overlay strength", "Dark gradient strength beneath poster text.", "range", 58, 0, 100, 2, "%"],
      ["cardTitleLines", "Card title clamp", "Maximum visible lines for card titles.", "range", 2, 1, 4, 1, "lines"],
      ["cardMetadataLayout", "Card metadata layout", "Arrange supporting card information.", "select", "stacked", [["stacked", "Stacked"], ["inline", "Inline"], ["compact", "Compact"]]],
      ["badgeCorner", "Quality badge position", "Corner used for the quality badge on movie cards.", "select", "top-left", [["top-left", "Top left"], ["top-right", "Top right"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"]]],
      ["badgeSize", "Quality badge size", "Font size of quality and rating badges.", "range", 11, 9, 17, 1, "px"],
      ["cardBorderStyle", "Card border treatment", "Outline style for movie cards.", "select", "subtle", [["none", "No border"], ["subtle", "Subtle line"], ["accent", "Accent edge"], ["glow", "Accent glow"]]],
      ["showCardFocusRing", "Keyboard focus on movie cards", "Keep a visible focus treatment for keyboard users.", "toggle", true]
    ]},
    { id: "motion", title: "Player, motion & accessibility", eyebrow: "05 · EXPERIENCE", description: "Refine motion, focus visibility, footer details, and the DRM Premium audio player.", controls: [
      ["showSectionDividers", "Section dividers", "Show a quiet divider between content sections.", "toggle", true],
      ["footerTextSize", "Footer text size", "Size of footer links and supporting text.", "range", 13, 10, 18, 1, "px"],
      ["footerLinkStyle", "Footer link treatment", "Visual style for footer links.", "select", "quiet", [["underline", "Underline"], ["accent", "Accent color"], ["quiet", "Quiet text"]]],
      ["footerPadding", "Footer vertical padding", "Space above and below footer content.", "range", 34, 12, 72, 2, "px"],
      ["motionIntensity", "Motion intensity", "Scale transitions from still to more expressive.", "range", 100, 0, 150, 5, "%"],
      ["motionDuration", "Motion duration", "Base duration for site hover and reveal transitions.", "range", 220, 80, 600, 20, "ms"],
      ["hoverDuration", "Hover response duration", "Speed of color and elevation changes on hover.", "range", 160, 60, 420, 20, "ms"],
      ["focusRingWidth", "Focus ring width", "Thickness of keyboard focus outlines.", "range", 2, 1, 5, 1, "px"],
      ["focusRingOffset", "Focus ring offset", "Distance between a control and its focus outline.", "range", 3, 0, 8, 1, "px"],
      ["reducedSiteMotion", "Reduce site motion", "Disable non-essential site motion for a calmer experience.", "toggle", false],
      ["highContrastControls", "High-contrast controls", "Increase contrast on interactive components.", "toggle", false],
      ["tapTargetSize", "Minimum tap target", "Minimum height for touch-friendly interactive controls.", "range", 42, 36, 60, 2, "px"],
      ["siteScrollbar", "Site scrollbar style", "Choose how website scrollbars appear; customizer bars remain hidden.", "select", "native", [["native", "Native"], ["thin", "Thin"], ["hidden", "Hidden, scrolling remains"]]],
      ["scrollbarTint", "Scrollbar tint", "Color of supported custom website scrollbar thumbs.", "color", "#565a65"],
      ["playerRadius", "Audio-player corner radius", "Roundness of the compact DRM audio player.", "range", 18, 0, 36, 1, "px"],
      ["playerOpacity", "Audio-player opacity", "Surface opacity of the DRM audio player.", "range", 96, 60, 100, 2, "%"],
      ["playerTimelineHeight", "Player timeline thickness", "Height of the audio playback timeline.", "range", 4, 2, 9, 1, "px"],
      ["playerButtonScale", "Player control scale", "Scale the player buttons independently from the player width.", "range", 100, 75, 130, 5, "%"],
      ["playerShadowStrength", "Player shadow strength", "Depth of the audio-player elevation shadow.", "range", 32, 0, 70, 2, "%"],
      ["showBackToTop", "Back-to-top affordance", "Show a compact, accessible return-to-top control after scrolling.", "toggle", false]
    ]},
    { id: "appearanceColors", title: "Website color states", eyebrow: "06 · APPEARANCE", description: "Fine-tune component colors and interaction states across the header, navigation, search, content, forms, footer, and player.", controls: [
      ["headerBorderColor", "Header border", "Color of the line separating the site header from the page.", "color", "#2b2d33"],
      ["brandWordmarkColor", "Brand wordmark", "Color of the main site-name text.", "color", "#f4f4f6"],
      ["brandHighlightColor", "Brand wordmark accent", "Color of the highlighted part of the site name.", "color", "#ff1717"],
      ["footerLinkColor", "Footer link text", "Color of links in the website footer.", "color", "#c4c6ce"],
      ["menuHoverSurfaceColor", "Menu hover surface", "Background color when the menu button is hovered or focused.", "color", "#282b34"],
      ["sidebarBorderColor", "Sidebar border", "Color of the navigation drawer outline.", "color", "#343741"],
      ["sidebarLinkTextColor", "Sidebar link text", "Default text color for navigation drawer links.", "color", "#c4c6ce"],
      ["sidebarHoverSurfaceColor", "Sidebar hover surface", "Background color behind a hovered navigation link.", "color", "#282b34"],
      ["sidebarHoverTextColor", "Sidebar hover text", "Text color for a hovered navigation link.", "color", "#ffffff"],
      ["sidebarActiveSurfaceColor", "Active navigation surface", "Background color for the current navigation item.", "color", "#351b20"],
      ["sidebarActiveTextColor", "Active navigation text", "Text color for the current navigation item.", "color", "#ff5151"],
      ["sidebarIconColor", "Sidebar icons", "Color of icons in the navigation drawer.", "color", "#a5a7b0"],
      ["categoryBorderColor", "Category strip border", "Color of the category strip divider.", "color", "#343741"],
      ["categoryHoverSurfaceColor", "Category hover surface", "Background color of an inactive category while hovered.", "color", "#282b34"],
      ["categoryHoverTextColor", "Category hover text", "Text color of an inactive category while hovered.", "color", "#ffffff"],
      ["categoryActiveBorderColor", "Active category border", "Outline color of the selected category chip.", "color", "#ff1717"],
      ["categoryActiveMarkerColor", "Active category marker", "Color of the selected category underline or indicator.", "color", "#ff1717"],
      ["playerSurfaceColor", "Audio player surface", "Background color of the DRM Premium audio player.", "color", "#101116"],
      ["searchTextColor", "Search text", "Text color typed into global search fields.", "color", "#f4f4f6"],
      ["searchPlaceholderColor", "Search placeholder", "Color of placeholder text in search fields.", "color", "#8c8f99"],
      ["searchBorderColor", "Search border", "Outline color of global search fields.", "color", "#343741"],
      ["searchFocusColor", "Search focus ring", "Border and focus-ring color while a search field is active.", "color", "#ff1717"],
      ["searchIconColor", "Search icon", "Color of search icons in the header.", "color", "#a5a7b0"],
      ["searchSubmitSurfaceColor", "Search button surface", "Background color of the search submit button.", "color", "#ff1717"],
      ["searchSubmitTextColor", "Search button text", "Text and icon color of the search submit button.", "color", "#ffffff"],
      ["searchSubmitHoverSurfaceColor", "Search button hover", "Background color of the search button on hover or focus.", "color", "#ff5151"],
      ["searchSubmitHoverTextColor", "Search button hover text", "Text and icon color of the search button on hover or focus.", "color", "#ffffff"],
      ["loginButtonSurfaceColor", "Login/Join button surface", "Background color of the header Login/Join action.", "color", "#ff1717"],
      ["loginButtonTextColor", "Login/Join button text", "Text color of the header Login/Join action.", "color", "#ffffff"],
      ["loginButtonHoverSurfaceColor", "Login/Join hover", "Background color of the header Login/Join action while hovered.", "color", "#d30f19"],
      ["headerAuthFieldSurfaceColor", "Header account field", "Background color of account fields shown in the header.", "color", "#17191f"],
      ["headerAuthFieldTextColor", "Header account field text", "Text color of email and password fields in the header.", "color", "#f4f4f6"],
      ["headerAuthFieldBorderColor", "Header account field border", "Outline color of account fields shown in the header.", "color", "#343741"],
      ["headerAuthFieldFocusColor", "Header account field focus", "Focus outline color for header account fields.", "color", "#ff1717"],
      ["sectionTitleTextColor", "Section title", "Color of movie and resource section titles.", "color", "#f4f4f6"],
      ["sectionAccentTextColor", "Section title accent", "Color of accent words within section titles.", "color", "#ff1717"],
      ["sectionDescriptionTextColor", "Section descriptions", "Color of supporting descriptions beneath section titles.", "color", "#a5a7b0"],
      ["sectionDividerColor", "Section divider", "Color of section rules and divider lines.", "color", "#343741"],
      ["cardTitleTextColor", "Card title", "Color of movie titles beneath poster artwork.", "color", "#f2f2f4"],
      ["cardMetadataTextColor", "Card metadata", "Color of year, language, and supporting card text.", "color", "#a5a7b0"],
      ["cardHoverBorderColor", "Card hover border", "Outline color when a movie card is hovered.", "color", "#ff1717"],
      ["cardHoverSurfaceColor", "Card hover surface", "Surface color of a movie card while hovered.", "color", "#20232b"],
      ["cardOverlayColor", "Poster text overlay", "Tint color used beneath text over poster artwork.", "color", "#101116"],
      ["signupFieldSurfaceColor", "Signup field surface", "Background color of signup and sign-in form fields.", "color", "#17191f"],
      ["signupFieldTextColor", "Signup field text", "Text color of signup and sign-in form fields.", "color", "#f4f4f6"],
      ["signupFieldBorderColor", "Signup field border", "Outline color of signup and sign-in form fields.", "color", "#343741"],
      ["signupFocusColor", "Signup focus ring", "Focus outline color for signup and sign-in fields.", "color", "#ff1717"],
      ["signupButtonSurfaceColor", "Signup action surface", "Background color of primary signup and sign-in actions.", "color", "#ff1717"],
      ["footerTextColor", "Footer text", "Color of footer text and supporting details.", "color", "#a5a7b0"],
      ["playerProgressColor", "Audio progress fill", "Color of the audio playback progress indicator.", "color", "#ff1717"]
    ]}
  ];

  const v3Keys = new Set(["headerVerticalPadding", "navItemPaddingInline", "navItemPaddingBlock", "navItemGap", "navItemMinHeight", "categoryBarPaddingInline", "categoryBarPaddingBlock", "categoryRowGap", "categoryBarMarginTop", "categoryBarMarginBottom", "sectionPaddingInline", "sectionPaddingTop", "sectionPaddingBottom", "sectionTitleMarginTop", "sectionTitleMarginBottom", "sectionContentGap", "pageTitleMarginBottom", "fieldColumnGap", "fieldInputPaddingInline", "fieldInputPaddingBlock", "headerBorderColor", "brandWordmarkColor", "brandHighlightColor", "footerLinkColor", "menuHoverSurfaceColor", "sidebarBorderColor", "sidebarLinkTextColor", "sidebarHoverSurfaceColor", "sidebarHoverTextColor", "sidebarActiveSurfaceColor", "sidebarActiveTextColor", "sidebarIconColor", "categoryBorderColor", "categoryHoverSurfaceColor", "categoryHoverTextColor", "categoryActiveBorderColor", "categoryActiveMarkerColor", "playerSurfaceColor", "searchTextColor", "searchPlaceholderColor", "searchBorderColor", "searchFocusColor", "searchIconColor", "searchSubmitSurfaceColor", "searchSubmitTextColor", "searchSubmitHoverSurfaceColor", "searchSubmitHoverTextColor", "loginButtonSurfaceColor", "loginButtonTextColor", "loginButtonHoverSurfaceColor", "headerAuthFieldSurfaceColor", "headerAuthFieldTextColor", "headerAuthFieldBorderColor", "headerAuthFieldFocusColor", "sectionTitleTextColor", "sectionAccentTextColor", "sectionDescriptionTextColor", "sectionDividerColor", "cardTitleTextColor", "cardMetadataTextColor", "cardHoverBorderColor", "cardHoverSurfaceColor", "cardOverlayColor", "signupFieldSurfaceColor", "signupFieldTextColor", "signupFieldBorderColor", "signupFocusColor", "signupButtonSurfaceColor", "footerTextColor", "playerProgressColor"]);
  const controls = [];
  for (const group of groups) {
    for (const raw of group.controls) {
      const [key, label, description, type, value, ...rest] = raw;
      const item = { key, label, description, type, defaultValue: value, groupId: group.id, introducedIn: v3Keys.has(key) ? 3 : 2, cssVar: "--drm-ui-" + key.replace(/[A-Z]/g, m => "-" + m.toLowerCase()) };
      if (type === "range") Object.assign(item, { min: rest[0], max: rest[1], step: rest[2], unit: rest[3] });
      if (type === "select") item.options = rest[0].map(([optionValue, optionLabel]) => ({ value: optionValue, label: optionLabel }));
      controls.push(Object.freeze(item));
    }
  }

  const extraDefaults = Object.fromEntries(controls.map(control => [control.key, control.defaultValue]));
  const defaults = Object.freeze({ ...baseDefaults, ...extraDefaults });
  const previousControls = Object.freeze(controls.filter(control => control.introducedIn < 3));
  const previousDefaults = Object.freeze({ ...baseDefaults, ...Object.fromEntries(previousControls.map(control => [control.key, control.defaultValue])) });
  const legacyDefaults = Object.freeze({ ...baseDefaults });
  const schema = Object.freeze({
    version: 3,
    baseDefaults: Object.freeze(baseDefaults),
    defaults,
    previousDefaults,
    previousControls,
    legacyDefaults,
    baseEnums: Object.freeze(baseEnums),
    baseBooleans: Object.freeze(baseBooleans),
    baseColors: Object.freeze(baseColors),
    groups: Object.freeze(groups.map(group => Object.freeze({ id: group.id, title: group.title, eyebrow: group.eyebrow, description: group.description }))),
    controls: Object.freeze(controls),
    extraDefaults: Object.freeze(extraDefaults),
    validateValue(control, value) {
      if (control.type === "color") return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
      if (control.type === "toggle") return typeof value === "boolean";
      if (control.type === "range") return typeof value === "number" && Number.isFinite(value) && value >= control.min && value <= control.max && (value - control.min) % control.step === 0;
      if (control.type === "select") return control.options.some(option => option.value === value);
      return false;
    },
    cssValue(control, value) {
      if (control.type === "range") {
        if (control.unit === "%") return String(value / 100);
        if (control.unit === "milli-em") return String(value / 1000) + "em";
        if (control.unit === "lines") return String(value);
        return String(value) + (control.unit || "");
      }
      if (control.type === "toggle") return value ? "1" : "0";
      return String(value);
    }
  });

  global.DRMUIPreferenceSchema = schema;
})(globalThis);

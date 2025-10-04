# ADR-005: Dark Mode Design System

**Date:** 2025-10-02 (Updated: 2025-10-03)  
**Status:** Superseded by v0.17.0 BLACK/CHARCOAL redesign  
**Refs:** Blueprint §7.6, Implementation Manual §1-6

---

## Context

### Original Design (v0.14.0)
The first dark mode implementation used slate colors:
- Slate-900/800/700 backgrounds (bluish-gray undertones)
- Professional but had subtle blue tint throughout
- User feedback: "too many blues, dark blues, navy"

### User Request (v0.17.0)
Requested pure BLACK and CHARCOAL theme:
- No blue undertones in grays
- True blacks and neutral charcoals
- Apple-like dark mode aesthetic
- High contrast for maximum readability
- Sleek, modern, professional

---

## Decision (v0.17.0 Update)

**Implement BLACK & CHARCOAL design system with pure neutrals:**

### Color Palette
```css
/* BLACK & CHARCOAL Backgrounds (no blue undertones) */
--bg-primary: #000000      /* pure black - main background */
--bg-secondary: #171717    /* neutral-900 - cards, panels */
--bg-tertiary: #262626     /* neutral-800 - elevated surfaces */
--bg-hover: #404040        /* neutral-700 - hover states */

/* Borders */
--border-subtle: #262626   /* neutral-800 - subtle borders */
--border-default: #404040  /* neutral-700 - default borders */

/* Text (High Contrast) */
--text-primary: #ffffff    /* pure white - primary text */
--text-secondary: #fafafa  /* neutral-50 - secondary text */
--text-tertiary: #a3a3a3   /* neutral-400 - muted text */

/* Accents (data-focused) */
--accent-primary: #3b82f6  /* blue-500 - primary actions */
--accent-success: #10b981  /* emerald-500 - success states */
--accent-warning: #f59e0b  /* amber-500 - warnings */
--accent-danger: #ef4444   /* red-500 - errors/delete */
```

### Tailwind Mapping
- `bg-neutral-950` → Pure black (#000000)
- `bg-neutral-900` → Charcoal (#171717)
- `bg-neutral-800` → Dark gray (#262626)
- `bg-neutral-700` → Medium gray (#404040)
- `text-white` → Pure white (#ffffff)
- `text-neutral-50/300/400` → Gray scale text

### Icon Strategy (Unchanged)
- **Library:** `lucide-react` (tree-shakeable, modern, consistent 24px scale)
- **Usage:** Minimal - only for navigation and essential actions
  - Navigation: Home, Target, Activity, TrendingUp, Settings
  - Actions: Trash2 (delete), ArrowLeft (back), Calendar, AlertTriangle
  - Upload: FileText
- **Removed:** All emoji-based navigation (⛳, 🏌️, 🎯, 📄, ⏳)
- **Kept:** Custom SVG flag in dispersion charts (data visualization)

### Navigation (Unchanged)
- **Sidebar:** Persistent left rail (64px collapsed, 240px on hover)
- **Activation:** Mouse hover (no hamburger click required)
- **Visual:** Icons-only when collapsed, icon+label when expanded
- **Behavior:** Smooth 300ms transition, always visible

### Component Patterns (v0.17.0 Updated)
- **Cards:** `bg-neutral-900` with `border-neutral-800` (pure charcoal on black)
- **Buttons:** Rounded-lg, transition-colors, emerald/blue accents
- **Tables:** `bg-neutral-800/50` headers, `divide-neutral-800`, hover states
- **Charts:** Transparent/neutral-900 backgrounds, white/neutral-300 axis labels
- **Stats Cards:** `bg-neutral-800/50` with minimal borders

### Typography (Unchanged)
- **Font:** Inter (already in use) - excellent for data density
- **Weights:** 300-700 range for hierarchy
- **Sizes:** Reduced from original (text-3xl → text-2xl) for modern feel

### Contrast Ratios (v0.17.0 Verified)
- **Primary text (white on black):** 21:1 (exceeds WCAG AAA)
- **Secondary text (neutral-50 on black):** 19:1 (exceeds WCAG AAA)
- **Tertiary text (neutral-400 on black):** 9:1 (exceeds WCAG AA)
- **Card borders (neutral-800 on black):** Visible separation maintained

---

## Consequences

### Positive (v0.17.0)
✅ **Pure Black Aesthetic:** True black background like Apple's dark mode  
✅ **No Color Cast:** Neutral grays with zero blue undertones  
✅ **Maximum Contrast:** White on black provides 21:1 contrast ratio  
✅ **Modern & Clean:** Sleek charcoal-on-black professional appearance  
✅ **Better Eye Comfort:** Pure blacks reduce eye strain vs. blue-tinted grays  
✅ **OLED Friendly:** True black (#000000) saves battery on OLED displays  
✅ **Data Focus:** Emphasis on content, not on colored UI chrome  

### From Original (v0.14.0 - Still Apply)
✅ **Professional Appearance:** Modern dark mode analytics platform aesthetic  
✅ **Better UX:** Reduced eye strain during extended analysis sessions  
✅ **Data Focus:** Removed golf-themed distractions, emphasis on metrics  
✅ **Improved Navigation:** Always-visible sidebar with hover expansion  
✅ **Icon Minimalism:** Strategic icon use (navigation only), cleaner content  
✅ **Consistency:** Cohesive color system across all pages and components  

### Neutral
- **Learning Curve:** Users familiar with slate colors need brief adjustment
- **Accessibility:** Exceeds WCAG AAA standards with 21:1 contrast

### Negative
- **Single Theme:** No light mode toggle (could add later if needed)
- **Stark Appearance:** Some users may prefer softer grays (can adjust if needed)

---

## Alternatives Considered

### v0.14.0 Alternatives
#### Alt 1: Light Mode with Refinements
Keep light theme but remove emojis and improve spacing.
- **Rejected:** User explicitly preferred dark mode inspired by Cursor IDE

#### Alt 2: Toggle Light/Dark Mode
Implement theme switcher with both modes.
- **Deferred:** Added complexity for MVP. Dark-first works well. Can add toggle in v1.1+ if requested.

#### Alt 3: Golf-Themed Dark Mode
Dark backgrounds with heavy green/golf imagery.
- **Rejected:** User wanted data-focused, not golf-themed. Keep golf context only in visualizations.

### v0.17.0 Alternatives
#### Alt 1: Keep Slate Colors (Blue-Tinted Grays)
Maintain existing slate-900/800/700 color system.
- **Rejected:** User explicitly disliked "blues dark blues navy" appearance

#### Alt 2: Gray Scale (Gray-###)
Use Tailwind's gray-900/800/700 instead of neutral.
- **Rejected:** Gray scale still has slight warm/cool tints. Neutral is truest to pure gray.

#### Alt 3: Zinc Scale
Use zinc-900/800/700 for slightly cooler neutrals.
- **Rejected:** User wanted pure BLACK and CHARCOAL, not tinted grays.

#### Chosen: Neutral Scale with Pure Black
Pure black (#000000) + neutral grays (#171717, #262626, #404040)
- **Selected:** Delivers on "BLACK and CHARCOAL" requirement, zero color cast, maximum contrast

---

## Implementation Notes

### v0.14.0 Files Modified (25 total)
**Foundation:**
- `app/globals.css` - CSS variables, dark mode base
- `tailwind.config.ts` - Dark mode configuration
- `app/layout.tsx` - Added `dark` class to html

**Components:**
- `components/Sidebar.tsx` - Complete redesign with hover activation
- `components/DeleteButton.tsx` - Lucide Trash2 icon
- `components/ScoreButton.tsx` - Removed emojis
- All session components (6 files) - Dark backgrounds, minimal icons
- All round components (4 files) - Dark styling

**Pages:**
- `app/page.tsx` - Dashboard dark mode
- `app/sessions/page.tsx` - Sessions list dark
- `app/sessions/[id]/page.tsx` - Session detail dark
- `app/rounds/page.tsx` - Rounds list dark
- `app/rounds/[id]/page.tsx` - Round detail dark
- `app/upload/page.tsx` - Upload wizard dark (5 steps)

### v0.17.0 Files Modified (Same 25 files)
**Color System Update:**
- `app/globals.css` - Updated CSS variables from slate to neutral/black
- All 25 TSX files - Batch replaced slate-### with neutral-### classes

**Replacement Pattern:**
```bash
slate-950 → neutral-950 (pure black)
slate-900 → neutral-950 (pure black) 
slate-800 → neutral-900 (charcoal #171717)
slate-700 → neutral-800 (dark gray #262626)
slate-600 → neutral-700 (medium gray #404040)
slate-500 → neutral-600
slate-400 → neutral-400
slate-300 → neutral-300
slate-100 → white (pure white #ffffff)
```

### Dependencies Added (v0.14.0)
- `lucide-react` (100 packages)

### Testing Performed
**v0.14.0:**
- Visual inspection of all pages
- Chart readability on dark backgrounds
- Navigation hover behavior
- Button and link hover states
- Table and card styling consistency

**v0.17.0:**
- Contrast ratio verification (WCAG AAA compliance)
- Color cast inspection (verified zero blue tint)
- Component visual regression testing
- Cross-browser rendering check

---

## References

- Apple Human Interface Guidelines - Dark Mode (inspiration for pure black aesthetic)
- Cursor IDE dark theme - Primary aesthetic reference (v0.14.0)
- Blueprint §7.6 (Design System) - UI specifications
- Implementation Manual §1-6 - Workflow compliance
- WCAG 2.1 Color Contrast Guidelines - Accessibility standards

---

**Version:** v0.17.0  
**Previous:** v0.14.0  
**Author:** Implementation following user requirements  
**Reviewed:** N/A (solo project)


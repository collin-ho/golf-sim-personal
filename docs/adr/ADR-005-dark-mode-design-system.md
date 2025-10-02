# ADR-005: Dark Mode Design System

**Date:** 2025-10-02  
**Status:** Accepted  
**Refs:** Blueprint §7.6, Implementation Manual §1-6

---

## Context

The original UI was functional but visually dated:
- White backgrounds everywhere (`bg-white`, `bg-gray-50`)
- Heavy emoji usage (⛳, 🏌️, 🎯, 📄, ⏳) throughout navigation and content
- Golf-themed gradients and colors (green-heavy palette)
- Basic Tailwind defaults without cohesive design system
- Out-of-the-box card shadows and styling

User feedback requested:
- Professional dark mode UI inspired by Cursor IDE and Claude.ai
- Minimal icon usage (only where helpful for recognition)
- Data-focused aesthetic, not golf-themed
- Hover-activated left sidebar navigation
- Clean, modern analytics platform appearance

---

## Decision

**Implement dark-first design system with the following specifications:**

### Color Palette
```css
/* Backgrounds */
--bg-primary: #0f172a      /* slate-900 - main app background */
--bg-secondary: #1e293b    /* slate-800 - cards, panels */
--bg-tertiary: #334155     /* slate-700 - elevated surfaces */
--bg-hover: #475569        /* slate-600 - hover states */

/* Borders */
--border-subtle: #334155   /* slate-700 */
--border-default: #475569  /* slate-600 */

/* Text */
--text-primary: #f1f5f9    /* slate-100 - primary text */
--text-secondary: #cbd5e1  /* slate-300 - secondary text */
--text-tertiary: #94a3b8   /* slate-400 - muted text */

/* Accents (data-focused) */
--accent-primary: #3b82f6  /* blue-500 - primary actions */
--accent-success: #10b981  /* emerald-500 - success states */
--accent-warning: #f59e0b  /* amber-500 - warnings */
--accent-danger: #ef4444   /* red-500 - errors/delete */
```

### Icon Strategy
- **Library:** `lucide-react` (tree-shakeable, modern, consistent 24px scale)
- **Usage:** Minimal - only for navigation and essential actions
  - Navigation: Home, Target, Activity, TrendingUp, Settings
  - Actions: Trash2 (delete), ArrowLeft (back), Calendar, AlertTriangle
  - Upload: FileText
- **Removed:** All emoji-based navigation (⛳, 🏌️, 🎯, 📄, ⏳)
- **Kept:** Custom SVG flag in dispersion charts (data visualization)

### Navigation
- **Sidebar:** Persistent left rail (64px collapsed, 240px on hover)
- **Activation:** Mouse hover (no hamburger click required)
- **Visual:** Icons-only when collapsed, icon+label when expanded
- **Behavior:** Smooth 300ms transition, always visible

### Component Patterns
- **Cards:** `bg-slate-800` with `border-slate-700` (subtle borders, not heavy shadows)
- **Buttons:** Rounded-lg, transition-colors, emerald/blue accents
- **Tables:** `bg-slate-700/50` headers, `divide-slate-700`, hover states
- **Charts:** Transparent/slate-800 backgrounds, slate-300 axis labels, readable tooltips
- **Stats Cards:** `bg-slate-700/50` with minimal borders

### Typography
- **Font:** Inter (already in use) - excellent for data density
- **Weights:** 300-700 range for hierarchy
- **Sizes:** Reduced from original (text-3xl → text-2xl) for modern feel

---

## Consequences

### Positive
✅ **Professional Appearance:** Modern dark mode analytics platform aesthetic  
✅ **Better UX:** Reduced eye strain, especially during extended analysis sessions  
✅ **Data Focus:** Removed golf-themed distractions, emphasis on metrics  
✅ **Improved Navigation:** Always-visible sidebar with hover expansion  
✅ **Icon Minimalism:** Strategic icon use (navigation only), cleaner content  
✅ **Consistency:** Cohesive color system across all pages and components  

### Neutral
- **Learning Curve:** Users familiar with old light UI need brief adjustment
- **Accessibility:** Dark mode requires careful contrast testing (addressed via slate scale)

### Negative
- **Single Theme:** No light mode toggle (could add later if needed)
- **Chart Adaptation:** Some chart elements needed color adjustments for dark backgrounds

---

## Alternatives Considered

### Alt 1: Light Mode with Refinements
Keep light theme but remove emojis and improve spacing.
- **Rejected:** User explicitly preferred dark mode inspired by Cursor IDE

### Alt 2: Toggle Light/Dark Mode
Implement theme switcher with both modes.
- **Deferred:** Added complexity for MVP. Dark-first works well. Can add toggle in v1.1+ if requested.

### Alt 3: Golf-Themed Dark Mode
Dark backgrounds with heavy green/golf imagery.
- **Rejected:** User wanted data-focused, not golf-themed. Keep golf context only in visualizations.

---

## Implementation Notes

### Files Modified (25 total)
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

### Dependencies Added
- `lucide-react` (100 packages)

### Testing Performed
- Visual inspection of all pages
- Chart readability on dark backgrounds
- Navigation hover behavior
- Button and link hover states
- Table and card styling consistency

---

## References

- Framer design system (https://www.framer.com) - Modern web design inspiration
- Cursor IDE dark theme - Primary aesthetic reference
- Blueprint §7 (Feature Specs) - UI requirements
- Implementation Manual §1-6 - Workflow compliance

---

**Version:** v0.14.0  
**Author:** Implementation following user requirements  
**Reviewed:** N/A (solo project)


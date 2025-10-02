# LLM Handoff Guide — FSX Practice App

---

**🤖 LLM INSTRUCTIONS: When this README is referenced (@README.md or @handoff-docs/README.md), automatically:**

1. **Create a new handoff document** for the current session
2. **Use the template structure** below
3. **Filename format:** `handoff-YYYYMMDD-HHMMSS.md` (current timestamp)
4. **Document all session accomplishments** since the last handoff
5. **Update version number** (increment appropriately)
6. **List recommended next steps** with effort/impact ratings
7. **Save to `/docs/handoff-docs/` directory**

---

## Overview
This guide outlines the standardized handoff format for transferring project knowledge between LLM coding sessions. The handoff ensures continuity, prevents knowledge gaps, and enables efficient continuation of development work.

## Handoff Structure Template

```
# 🚀 Session Handoff - FSX Practice App (v[VERSION])

---

## ✅ Current State Summary

### **Milestones Complete:**
- ✅ **[M#]** - [Milestone Description]
- ✅ **[M#]** - [Milestone Description]

### **Latest Version:** v[VERSION] ([DATE])

### **What Works:**
- ✅ [Feature/Functionality 1]
- ✅ [Feature/Functionality 2]

---

## 📝 This Session Accomplishments (v[PREV_VERSION] - v[CURRENT_VERSION])

1. **[Feature 1]** - [Brief description of what was implemented]
2. **[Feature 2]** - [Brief description of what was implemented]

---

## 🎯 Recommended Next Steps

### **Option 1: [High Priority Feature]** ([Effort: Medium|Small|Large | Impact: High|Medium|Low])
**[Brief description of the feature and why it's recommended]**
- [Key implementation points]
- [Expected outcomes]

### **Option 2: [Next Priority Feature]** ([Effort: Medium|Small|Large | Impact: High|Medium|Low])
**[Brief description of the feature and why it's recommended]**
- [Key implementation points]

### **Option 3: [Expansion Feature]** ([Effort: Medium|Small|Large | Impact: High|Medium|Low])
**[Brief description of the feature and why it's recommended]**

### **Option 4: [Infrastructure Feature]** ([Effort: Medium|Small|Large | Impact: High|Medium|Low])
**[Brief description of the feature and why it's recommended]**

---

## 📚 Required References for Next Chat

**CRITICAL: Always consult these documents before making changes:**

### **1. Blueprint** (`/docs/blueprint.md`)
- Section §[X]: [What this section covers]
- Section §[Y]: [What this section covers]

### **2. Implementation Manual** (`/docs/cursor_implementation_manual_v_0.md`)
- [Key workflow points to remember]
- [Standard plan template reference]

### **3. ADRs** (`/docs/adr/`)
- ADR-[###]: [ADR title and key decision]
- ADR-[###]: [ADR title and key decision]

---

## 🗂️ Key Project Structure

```
/docs/blueprint.md                    ← [Purpose]
/docs/cursor_implementation_manual_v_0.md  ← [Purpose]
/docs/adr/ADR-###.md                   ← [Purpose]
/drills/DRILL-###.json                 ← [Purpose]
/schemas/{json,zod}/                   ← [Purpose]
/lib/scoring/                          ← [Purpose]
/app/api/                              ← [Purpose]
/app/{upload,sessions,rounds}/         ← [Purpose]
/components/                           ← [Purpose]
/tools/fsx_round_export.js             ← [Purpose]
/scripts/                              ← [Purpose]
/fixtures/practice/*.csv               ← [Purpose]
/fixtures/rounds/*.csv                 ← [Purpose]
```

---

## 💬 Copy This to Start Your Next Chat:

```
We just completed v[CURRENT_VERSION] with [major accomplishment].

REFERENCE THESE BEFORE ANY CHANGES:
- @blueprint.md ([key sections])
- @cursor_implementation_manual_v_0.md ([key points])
- Review /docs/adr/ for decisions

CURRENT STATE:
- M[X], M[Y], M[Z] milestones complete
- [Current capabilities summary]
- [What works summary]

WHAT WORKS:
- [Feature 1]
- [Feature 2]

NEXT PRIORITIES (pick one):
1. [Option 1 description]
2. [Option 2 description]
3. [Option 3 description]
4. [Option 4 description]

Follow Implementation Manual §1-6 workflow for any new features.
```
```

## How to Create a Handoff

### 0. **Output Format**
- **ALWAYS output the handoff as a .md file** in this directory
- **Filename format:** `handoff-YYYYMMDD-HHMMSS.md`
- **Include exact timestamp** in the document header
- **Include LLM instructions** at the top telling future LLMs what to output when referenced

### 1. **Update Version Numbers**
- Increment version following semantic versioning
- Update date to current date
- Reference previous version range (e.g., "v0.8.3 - v0.9.4")

### 2. **Assess Current State**
- Review blueprint milestones (§13 Roadmap)
- List completed features that are working
- Note any known issues or limitations

### 3. **Document Session Accomplishments**
- List major features implemented in this session
- Include implementation details and decisions made
- Reference blueprint sections and ADRs created/updated

### 4. **Plan Next Steps**
- Prioritize based on:
  - **Impact**: High = unlocks major functionality
  - **Effort**: Small = quick wins, Medium = substantial features
  - **Dependencies**: What blocks other work
- Provide 4 options to give flexibility in direction

### 5. **Reference Critical Documents**
- Always include Blueprint, Implementation Manual, and relevant ADRs
- Specify which sections are most relevant for next work
- Include version numbers if multiple exist

### 6. **Project Structure Overview**
- Keep this consistent - shows the LLM where to find things
- Update if major structural changes occurred

### 7. **Create Chat Starter Template**
- Concise summary for pasting into next chat
- References the key documents to consult
- Lists current capabilities and next priorities

## Handoff Creation Checklist

- [ ] Version incremented and dated
- [ ] Milestones accurately reflected
- [ ] All working features documented
- [ ] Session accomplishments listed with details
- [ ] 4 prioritized next steps with effort/impact
- [ ] Critical references specified with sections
- [ ] Project structure current and accurate
- [ ] Chat starter template ready to copy-paste

## Quality Guidelines

**Keep it Concise:** Focus on facts, not fluff. Include just enough context for continuity.

**Be Specific:** Reference exact blueprint sections, ADR numbers, and version numbers.

**Stay Current:** Update all version numbers, dates, and capability lists.

**Prioritize Clearly:** Use the effort/impact framework for next steps.

**Reference First:** Always point to blueprint and ADRs as source of truth.

---

**Created:** [Current Date]
**Version:** 1.0
**Purpose:** Standardize knowledge transfer between LLM coding sessions

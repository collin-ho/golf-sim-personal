(async function() {
    // ===== Config =====
    const DROP_ALWAYS_ZERO = true; // set to false to keep columns that are often zero
    const dropKeys = ["face_to_target_deg","lie_deg","loft_deg","face_impact_h_mm","face_impact_v_mm","closure_rate_dps"];
  
    // ===== Helpers =====
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    
    // Scroll page to load all shot details
    for (let i = 0, still = 0, last = 0; i < 60 && still < 3; i++) {
      window.scrollTo(0, document.body.scrollHeight);
      await sleep(250);
      const h = document.body.scrollHeight;
      still = (h === last) ? still + 1 : 0;
      last = h;
    }
    window.scrollTo(0, 0);
  
    const parseNum = t => { const m=(t||"").replace(/,/g,"").match(/-?\d+(\.\d+)?/); return m?+m[0]:null; };
    const signedRL = t => { const n=parseNum(t)??0; const u=(t||"").toUpperCase(); return u.includes("R")?+n:u.includes("L")?-n:n; };
    const upDown = t => { const n=parseNum(t)??0; return /up/i.test(t)?+n:/down/i.test(t)?-n:n; };
    const openClosed = t => { const n=parseNum(t)??0; return /open/i.test(t)?+n:/closed/i.test(t)?-n:n; };
    const inOut = t => { const n=parseNum(t)??0; return /in-?out/i.test(t)?+n:/out-?in/i.test(t)?-n:n; };
    const text = el => (el?.textContent || "").trim();
    const sanitize = s => (s||"").replace(/[^\w\-]+/g,"_").replace(/_+/g,"_").replace(/^_|_$/g,"");
  
    const labelMap = {
      "Carry":"carry_yd","Total Distance":"total_yd","Ball Speed":"ball_speed_mph","Launch Angle":"launch_deg",
      "Total Spin":"total_spin_rpm","Push/Pull":"push_pull_deg","Side Spin":"side_spin_rpm","Back Spin":"back_spin_rpm",
      "Descent Angle":"descent_deg","Peak Height":"peak_height_yd","Offline":"offline_yd",
      "Club Speed":"club_speed_mph","Club Speed at Impact Location":"club_speed_impact_mph","Efficiency":"smash",
      "Angle of Attack":"aoa_deg","Club Path":"club_path_deg","Face to Target":"face_to_target_deg",
      "Lie":"lie_deg","Loft":"loft_deg","Face Impact Horizontal":"face_impact_h_mm","Face Impact Vertical":"face_impact_v_mm",
      "Closure Rate":"closure_rate_dps"
    };
  
    const keep = new Set([
      "session_id","session_course","session_date","session_par","session_tees",
      "hole","hole_par","hole_score","auto_putt_strokes",
      "shot","shot_id","club","result",
      "carry_yd","total_yd","offline_yd",
      "ball_speed_mph","launch_deg","total_spin_rpm","push_pull_deg","side_spin_rpm","back_spin_rpm",
      "descent_deg","peak_height_yd",
      "club_speed_mph","club_speed_impact_mph","smash","aoa_deg","club_path_deg","face_to_target_deg",
      "lie_deg","loft_deg","face_impact_h_mm","face_impact_v_mm","closure_rate_dps"
    ]);
    if (DROP_ALWAYS_ZERO) dropKeys.forEach(k => keep.delete(k));
  
    const toCSV = (rows) => {
      const cols = [...keep];
      const esc = v => v==null ? "" : (typeof v === "string" && /[",\n]/.test(v)) ? `"${v.replace(/"/g,'""')}"` : v;
      const lines = [cols.join(",")];
      rows.forEach(r => lines.push(cols.map(c => esc(r[c])).join(",")));
      return lines.join("\n");
    };
  
    // ===== Page context =====
    // Extract scorecard summary (Course, Date, Par, Tees)
    const summaryData = {};
    const summaryItems = document.querySelectorAll('.scorecard-summary-item');
    summaryItems.forEach(item => {
      const labelEl = item.querySelector('label');
      if (!labelEl) return;
      const label = text(labelEl).replace(':', '').toLowerCase();
      const value = text(item).replace(text(labelEl), '').trim();
      summaryData[label] = value;
    });
    
    const session_course = summaryData.course || null;
    const session_date   = summaryData.date || null;
    const session_par    = summaryData.par || null;
    const session_tees   = summaryData['tee name'] || null;
    const session_id     = new URLSearchParams(location.search).get("SessionID") || null;
    
    // Extract session settings (weather, conditions)
    const sessionSettings = {};
    const settingsItems = document.querySelectorAll('.scorecard-settings-item');
    settingsItems.forEach(item => {
      const labelEl = item.querySelector('label');
      if (!labelEl) return;
      const label = text(labelEl).replace(':', '').trim();
      const value = text(item).replace(text(labelEl), '').trim();
      sessionSettings[label] = value;
    });
    
    const baseFile       = ["fsx", sanitize(session_course), sanitize(session_date)].filter(Boolean).join("_") || "fsx_round_export";
    const fileName       = `${baseFile}.csv`;
    
    console.log('📊 Scorecard Summary:', { session_course, session_date, session_par, session_tees });
    console.log('🌤️  Session Settings:', sessionSettings);
  
    // ===== Extract scorecard table (hole scores with decimals) =====
    const holeScores = new Map();
    const scorecardRows = document.querySelectorAll('table tr');
    for (const tr of scorecardRows) {
      const cells = tr.querySelectorAll('td');
      if (cells.length === 0) continue;
      
      // Find the row with player scores (first cell contains "Me" or similar)
      const firstCell = text(cells[0]);
      if (firstCell === 'Me' || firstCell.toLowerCase().includes('player')) {
        // Extract scores from cells (skip first cell, skip "OUT"/"IN"/"Total" cells)
        let holeNum = 1;
        for (let i = 1; i < cells.length; i++) {
          const cellText = text(cells[i]);
          const score = parseNum(cellText);
          
          // Skip summary columns (OUT, IN, Total have larger values or specific patterns)
          if (score !== null && score < 20 && holeNum <= 18) {
            holeScores.set(holeNum, score);
            holeNum++;
          }
        }
        console.log(`⛳ Extracted ${holeScores.size} hole scores from scorecard`);
        break;
      }
    }
  
    // ===== Hole header resolution (robust) =====
    function findPrecedingHoleHeader(el) {
      let node = el;
      while (node) {
        let sib = node.previousElementSibling;
        while (sib) {
          if (sib.matches(".hole-header")) return sib;
          const headers = sib.querySelectorAll?.(".hole-header");
          if (headers && headers.length) return headers[headers.length - 1];
          sib = sib.previousElementSibling;
        }
        node = node.parentElement;
      }
      return null;
    }
    function holeNumberFor(el) {
      const hdr = findPrecedingHoleHeader(el);
      const txt = hdr ? hdr.innerText : "";
      const m = (txt || "").match(/Hole\s+(\d+)/i);
      return m ? +m[1] : null;
    }
    function holeParFor(el) {
      const hdr = findPrecedingHoleHeader(el);
      const parTxt = hdr?.querySelector(".hole-par")?.innerText || (hdr?.innerText || "");
      const m = parTxt.match(/Par\s+(\d+)/i);
      return m ? +m[1] : null;
    }
    function autoPuttForTable(table) {
      const puttRow = table.querySelector("tbody tr.putt-row");
      if (!puttRow) return null;
      const m = puttRow.innerText.match(/Auto Putt Strokes:\s*(\d+)/i);
      return m ? +m[1] : null;
    }
  
    // ===== Scrape all tables + dedupe =====
    const tables = Array.from(document.querySelectorAll("table.hole-shots-table"));
    const seen = new Set();
    const rows = [];
    let missingHoleHeaders = 0, dupesSkipped = 0, shotRowsSeen = 0;
  
    tables.forEach((table) => {
      const tbody = table.querySelector("tbody");
      if (!tbody) return;
  
      const hole = holeNumberFor(table);
      const hole_par = holeParFor(table);
      if (!hole) missingHoleHeaders++;
  
      const auto_putt_strokes = autoPuttForTable(table) ?? null;
  
      const trs = Array.from(tbody.children);
      for (let i = 0; i < trs.length; i++) {
        const r = trs[i];
        if (!r.classList.contains("shot-row")) continue;
        shotRowsSeen++;
  
        const tds = r.querySelectorAll("td");
        const shot   = parseNum(text(tds[0]));
        const club   = text(tds[1]);
        const result = text(tds[2]);
        const carryCell   = text(tds[3]);
        const totalCell   = text(tds[4]);
        const offlineCell = text(tds[5]);
  
        const shotId = r.querySelector('a.delete-shot[data-shot-id]')?.getAttribute('data-shot-id') || null;
  
        // dedupe key: prefer ShotID, else composite
        const key = shotId
          ? `id:${shotId}`
          : `h:${hole}|s:${shot}|c:${club}|cy:${carryCell}|ty:${totalCell}|o:${offlineCell}`;
  
        if (seen.has(key)) { dupesSkipped++; continue; }
        seen.add(key);
  
        const row = {
          session_id, session_course, session_date, session_par, session_tees,
          hole: hole ?? null,
          hole_par,
          hole_score: holeScores.get(hole) ?? null,
          auto_putt_strokes,
          shot: shot ?? null,
          shot_id: shotId,
          club, result,
          carry_yd: parseNum(carryCell),
          total_yd: parseNum(totalCell),
          offline_yd: signedRL(offlineCell)
        };
  
        // parse hidden analysis sibling if present
        const a = r.nextElementSibling;
        if (a && a.classList.contains("shot-analysis")) {
          const items = Array.from(a.querySelectorAll(".shot-analysis-item"));
          items.forEach(it => {
            const label = text(it.querySelector(".shot-analysis-item-label"));
            const raw   = (it.querySelector(".shot-analysis-item-data")?.innerText || "").trim();
            const key = labelMap[label];
            if (!key) return;
            let val;
            if (label === "Offline" || label === "Push/Pull") val = signedRL(raw);
            else if (label === "Angle of Attack") val = upDown(raw);
            else if (label === "Face to Target") val = openClosed(raw);
            else if (label === "Club Path") val = inOut(raw);
            else val = parseNum(raw);
            row[key] = val;
          });
        }
  
        rows.push(row);
      }
    });
  
    // Sort cleanly
    rows.sort((a,b) => (a.hole??0)-(b.hole??0) || (a.shot??0)-(b.shot??0));
  
    // Build CSV + download (with BOM)
    const csv = toCSV(rows);
    const blob = new Blob(["\uFEFF"+csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    try { await navigator.clipboard.writeText(csv); } catch {}
  
    console.log(`\n✅ FSX Round Export Complete!`);
    console.log(`📁 File: ${fileName}`);
    console.log(`📊 Shots: ${rows.length} (from ${tables.length} hole tables)`);
    console.log(`🏌️  Course: ${session_course || '(not set)'}`);
    console.log(`📅 Date: ${session_date || '(not set)'}`);
    console.log(`⛳ Par: ${session_par || '(not set)'} • Tees: ${session_tees || '(not set)'}`);
    console.log(`🌤️  Weather: Temp ${sessionSettings['Temp'] || '?'}, Wind ${sessionSettings['Wind'] || '?'}, Elevation ${sessionSettings['Elevation'] || '?'}`);
    console.log(`\n📈 Stats: Shot rows seen: ${shotRowsSeen}, duplicates skipped: ${dupesSkipped}, tables missing hole header: ${missingHoleHeaders}`);
  })();
  

(() => {
  'use strict';

  // ---------- 0) DOM ----------
  const canvas = document.getElementById('game');
  if (!canvas) { console.error('#game canvas not found'); return; }
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const hiscoreEl = document.getElementById('hiscore');
  const livesEl = document.getElementById('lives');

  const overlay = document.getElementById('overlay');
  const card = document.getElementById('overlay-card');


  const setScore = (n) => { if (scoreEl)  scoreEl.textContent  = String(n).padStart(5,'0'); };
  const setHi    = (n) => { if (hiscoreEl) hiscoreEl.textContent = String(n).padStart(5,'0'); };
  const setLives = (n) => { if (livesEl)   livesEl.textContent   = `LIVES: ${n}`; };

  // ---------- Shared DPR ----------
  const DPR = Math.max(1, Math.min(2, Math.floor(window.devicePixelRatio || 1)));

  // ---------- Background FX (glitter rain behind cabinet) ----------
  const fxCanvas = document.getElementById('bgFX');
  const fx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;

  function resizeFX() {
    if (!fxCanvas || !fx) return;
    const frame = document.querySelector('.game-frame') || canvas.parentElement;
    const rect = frame.getBoundingClientRect();
    fxCanvas.width  = Math.floor(rect.width  * DPR);
    fxCanvas.height = Math.floor(rect.height * DPR);
    fx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  if (fx) {
    resizeFX();
    window.addEventListener('resize', resizeFX);
  }

  const sparkles = [], streaks = [];
  function seedFX() {
    if (!fx) return;
    sparkles.length = 0; streaks.length = 0;
    const W = fxCanvas.width / DPR, H = fxCanvas.height / DPR;
    for (let i = 0; i < 26; i++) {
      sparkles.push({ x: Math.random()*W, y: Math.random()*H, r: 1 + Math.random()*1.2, t: Math.random()*Math.PI*2, sp: 1 + Math.random()*1.5 });
    }
    for (let i = 0; i < 14; i++) {
      streaks.push({ x: Math.random()*W, y: -Math.random()*H, len: 6 + Math.random()*20, v: 70 + Math.random()*60 });
    }
  }
  if (fx) seedFX();

  let lastFx = performance.now();
  function drawFX(ts) {
    if (!fx) return;
    const dt = Math.min(32, ts - lastFx); lastFx = ts;
    const W = fxCanvas.width / DPR, H = fxCanvas.height / DPR;

    fx.clearRect(0, 0, W, H);

    // sparkles
    for (const s of sparkles) {
      s.t += 0.002 * dt * s.sp;
      const a = 0.45 + 0.35 * Math.sin(s.t);
      fx.fillStyle = `rgba(255,255,255,${a})`;
      fx.fillRect(s.x, s.y, s.r, s.r);
    }

    // streaks
    fx.strokeStyle = 'rgba(255,255,255,0.35)';
    fx.lineWidth = 1; fx.lineCap = 'round';
    for (const st of streaks) {
      st.y += (st.v * dt) / 1000;
      if (st.y - st.len > H) { st.y = -10; st.x = Math.random()*W; }
      fx.beginPath(); fx.moveTo(st.x, st.y - st.len); fx.lineTo(st.x, st.y); fx.stroke();
    }

    requestAnimationFrame(drawFX);
  }
  if (fx) requestAnimationFrame(drawFX);

  // ---------- Overlay manager ----------
  function showOverlay(mode, data = {}) {
    overlay.dataset.mode = mode;
    overlay.classList.add('show');
    overlay.classList.toggle('ranking', mode === 'quiz' && !!data.ranking); // <—
    overlay.dataset.theme = data.theme || 'plant';                           // <—
    card.innerHTML = renderOverlay(mode, data);
    bindOverlayEvents(mode, data);
  }
  
  
  function hideOverlay() {
    overlay.classList.remove('show');
    overlay.dataset.mode = 'hidden';
    delete overlay.dataset.theme;   // clear quiz theme
    card.innerHTML = '';            // remove old markup
  }
  

  function renderOverlay(mode, data) {
    switch (mode) {
      case 'gameover':
        return `
          <h2>All lives used!</h2>
          <p>Press Enter or click to restart.</p>
          <div class="row"><button id="restartBtn" class="btn">Restart</button></div>
        `;
      case 'final':
        return `
          <h2>Congratulations! 🥳</h2>
          <p>You finished the game and unlocked the final prize: a birthday letter.</p>
          <div class="final-actions">
            <a class="btn" id="letterLink" href="./prizes/birthday-letter.html">Open Letter</a>
            <button class="btn" id="restartBtn2">Play again</button>
          </div>
        `;
      case 'gift':
        return `
          <img id="giftImg" alt="Gift" src="${data.src || giftUrlFor(0)}" />
          <div class="row" style="margin-top:12px;">
            <button id="giftOk" class="btn">Confirm</button>
          </div>
        `;
      case 'quiz': {
        const isRanking = !!data.ranking;

        if (isRanking) {
          return `
            <button id="quizClose" class="btn" aria-label="Close">✕</button>
            <div class="ranking-below">
              <div class="ranking-list" id="rankingList">
                ${data.items.map((t, i) => `
                  <div class="ranking-item" draggable="true">
                    <span class="rank-number">${i + 1}</span>
                    <span class="item-text">${t}</span>
                    <span class="drag-handle">⋮⋮</span>
                  </div>
                `).join('')}
              </div>
              <div class="ranking-actions">
                <button id="claimGift" class="btn btn-success" disabled>Claim gift</button>
                <button id="quizSend"  class="btn btn-primary">Send</button>
              </div>
            </div>
          `;
        }

        // text-question mode
        return `
          <button id="quizClose" class="btn" aria-label="Close">✕</button>
          <div class="quiz-body">
            <input id="quizInput" type="text" placeholder="Type your answer…" autocomplete="off" />
            <div class="quiz-actions">
              <button id="quizSend" class="btn btn-primary">Send</button>
              <button id="claimGift" class="btn btn-success" disabled>Claim gift</button>
            </div>
            <div id="quizReply" class="quiz-reply"></div>
          </div>
        `;
      }
      default:
        return '';
    }
  }

  function bindOverlayEvents(mode, data) {
    if (mode === 'gameover') { document.getElementById('restartBtn')?.addEventListener('click', resetGame); return; }
    if (mode === 'final')    { document.getElementById('restartBtn2')?.addEventListener('click', resetGame); return; }
    if (mode === 'gift')     { document.getElementById('giftOk')?.addEventListener('click', () => { hideOverlay(); state.running = true; }); return; }

    if (mode === 'quiz') {
      document.getElementById('quizClose')?.addEventListener('click', () => { hideOverlay(); state.running = true; });

      const sendBtn  = document.getElementById('quizSend');
      const claimBtn = document.getElementById('claimGift');

      if (data.ranking) {
        setupDragAndDrop();
        sendBtn?.addEventListener('click', async () => {
          const list = document.getElementById('rankingList');
          const answer = Array.from(list.querySelectorAll('.item-text'))
            .map(el => el.textContent);
          await submitQuiz({ question: currentQuestionText(), answer: answer.join(' → ') });
        });
      } else {
        const input = document.getElementById('quizInput');
        input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendBtn?.click(); });
        sendBtn?.addEventListener('click', async () => {
          const val = input.value.trim();
          if (!val) return setReply('Please type an answer first.');
          await submitQuiz({ question: currentQuestionText(), answer: val });
        });
        input?.focus();
      }

      claimBtn?.addEventListener('click', () => {
        const qIndex = Math.min(state.hitCount - 1, QUESTIONS.length - 1);
        hideOverlay();
        // optional: clear obstacles so player has a breather
        state.obstacles && (state.obstacles.length = 0);
        showOverlay('gift', { src: giftUrlFor(qIndex) });
        state.running = false;
      });
    
    }
  }

  function setReply(text) {
    const el = document.getElementById('quizReply');
    if (el) el.textContent = text || '';
  }

  async function submitQuiz(payload) {
    const sendBtn = document.getElementById('quizSend');
    const claim = document.getElementById('claimGift');
    try {
      if (sendBtn) sendBtn.disabled = true;
      setReply('Thinking…');
      const rsp = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!rsp.ok) throw new Error(`HTTP ${rsp.status}`);
      const data = await rsp.json();
      setReply(data.reply || '(no response)');
      if (claim) claim.disabled = false;
    } catch (err) {
      console.error(err);
      setReply('Error contacting the AI. Try again.');
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  // ---------- Ranking DnD ----------
  function setupDragAndDrop() {
    const list = document.getElementById('rankingList');
    if (!list) return;
    let dragged = null;
    list.querySelectorAll('.ranking-item').forEach(item => {
      item.addEventListener('dragstart', (e) => { dragged = item; item.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      item.addEventListener('dragend',   ()  => { item.classList.remove('dragging'); dragged = null; updateRankNumbers(); });
      item.addEventListener('dragover',  (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
      item.addEventListener('drop',      (e) => {
        e.preventDefault();
        if (!dragged || dragged === item) return;
        const r = item.getBoundingClientRect();
        const before = (e.clientY < r.top + r.height/2);
        list.insertBefore(dragged, before ? item : item.nextSibling);
      });
    });
  }
  function updateRankNumbers() {
    document.querySelectorAll('.ranking-item .rank-number').forEach((n, i) => n.textContent = i + 1);
  }

  // ---------- 1) Canvas DPI ----------
  function resizeCanvas() {
    const displayWidth  = Math.min(1000, Math.max(640, window.innerWidth * 0.9));
    const displayHeight = 300;
    canvas.style.width  = displayWidth + 'px';
    canvas.style.height = displayHeight + 'px';
    canvas.width  = Math.floor(displayWidth  * DPR);
    canvas.height = Math.floor(displayHeight * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // keep FX sized with cabinet
    if (fx) resizeFX();
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // ---------- 2) Constants & assets ----------
  const groundY = 240, gravity = 0.9, jumpVelocity = -13.5, maxFallSpeed = 20;
  const initialSpeed = 6.5, GAP_COEFF = 0.9, MAX_GAP_COEFF = 1.8;

  const friendImg = new Image(); friendImg.src = './friend.png';
  friendImg.onerror = () => console.warn('friend.png failed to load (check path/case)');
  const imgHorizon = new Image(); imgHorizon.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABLAAAAAMAgMAAAAPCKxBAAAABlBMVEX///9TU1NYzE1OAAAAAXRSTlMAQObYZgAAALJJREFUeF7t1EEKAyEMhtEvMNm7sPfJEVyY+1+ltLgYAsrQCtWhbxEhQvgxIJtSZypxa/WGshgzKdbq/UihMFMlt3o/CspEYoihIMaAb6mCvM6C+BTAeyo+wN4yykV/6pVfkdLpVyI1hh7GJ6QunUoLEQlQglNP2nkQkeF8+ei9cLxMue1qxVRfk1Ej0s6AEGWfVOk0QUtnK5Xo0Lac6wpdtnQqB6VxomPaz+dgF1PaqqmeWJlz1jYUaSIAAAAASUVORK5CYII=';
  const imgCloud   = new Image(); imgCloud.src   = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAC4AAAAOCAQAAAD6HOaKAAAAU0lEQVR4XrWSsQkAQAgD3X9El/ELixQpJHCfdApnUCtXz7o49cgagaGPaq4rIwAP9s/C7R7UX3inJ0BDb6qWDC7ScOR/QWjRlFizuPwLtTLj+qkH6DjD2wLtikUAAAAASUVORK5CYII=';
  const imgObstacleSmall = new Image(); imgObstacleSmall.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGYAAAAjCAMAAABRlI+PAAAADFBMVEX////////39/dTU1PhglcSAAAAAXRSTlMAQObYZgAAAPNJREFUeF7tlkEKwzAMBLXr//+5iQhU7gRRQkyhZI+DhwH74jhmO+oIJBVwURljuAXagG5QqkSgBLqg3JnxJ1Cb8SmQ3o6gpO85owGlOB4m2BNKJ11BSd01owGlOHkcIAuHkz6UNpPKgozPM54dADHjJuNhZiJxdQCQgZJeBczgCAAy3yhPJvcnmdC9mZwBIsQMFV5AkzHBNknFgcKM+oyDIFcfCAoy03m+jSMIcmoVZkKqSjr1fghyahRmoKRUHYLiSI1SMlCq5CDgX6BXmKkfn+oQ0KEyyrzoy8GbXJ9xrM/YjhUZgl9nnsyTCe9rgSRdV15CwRcIEu8GGQAAAABJRU5ErkJggg==';
  const imgObstacleLarge = new Image(); imgObstacleLarge.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJYAAAAyCAMAAACJUtIoAAAACVBMVEX////39/dTU1OabbyfAAAAAXRSTlMAQObYZgAAAXhJREFUeF7t2NGqAjEMANGM///RlwvaYQndULuFPJgHUYaEI6IPhgNAOA8HZ+3U6384F5y1U6YzAZTWG+dZamnFEstBFtCKJZSHWMADLJ18z+JqpQeLdKoDC8siC5iFCQs4znIxB5B1t6F3lQWkL4N0JsF+u6GXJdbI+FKW+yWr3lhgCZ2VSag3Nlk/FnRkIRbasLCO0oulikMsvmGpeiGLZ1jOMgtIP5bODivYYUXEIVbwFCt4khVssRgsgidZwQaLd2A8m7MYLGTl4KeQQs2y4kMAMGGlmQViDIb5O6xZnnLD485dIBzqDSE1yyFdL4Iqu4XJqUUWl/NVAFSZq1P6a5aqbAUM2epQbBioWflUBABiUyhYyZoCBev8XyMAObDNOhOAfiyxmHU0YNlldGAphGjFCjA3YkUn1o/1Y3EkZFZ5isCC6NUgwDBn1RuXH96doNfAhDXfsIyJ2AnolcCVhay0kcYbW0HvCO8OwIcJ3GzkORpkFuUP/1Ec8FW1qJkAAAAASUVORK5CYII=';

  // ---------- 3) State ----------
  const state = {
    running:false, gameOver:false, speed:initialSpeed, distance:0, score:0,
    hiScore:Number(localStorage.getItem('friend_runner_hiscore')||'0')||0,
    spawnTimer:0, obstacles:[], clouds:[], lives:18, hitCount:0,
    friend:{ x:60, y:240, width:78, height:78, vy:0, onGround:true },
    sky:{ phase:0, speed:0.003 },
  };

  const GIFTS = {
    0: "bear.gif",          // Q1 (unchanged)
    1: "ntu.gif",           // Q2
    2: "medal.gif",         // Q3
    3: "moral compass.gif", // Q4 (filename has a space)
  };
  
  function giftUrlFor(qIndex) {
    const fname = GIFTS[qIndex] || "bear.gif";
    return "./gifts/" + encodeURI(fname); // handle spaces safely
  }

  const QUESTIONS = [
    { type: 'text',    theme: 'plant', question: "Who are you? If user answers 'keira', you say 'welcome to the game'. Else, say 'why are you here, the game is not for you'. "},
    { type: 'ranking', theme: 'rose',  question: "rank who you hate most. you should answer 'interesting choice'",
      items: ['donald trump','your first ex','dolores umbridge','reina for making this list','kohei','suzy for making this game'] },
    { type: 'text',    theme: 'trees', question: "Would you rather go to a debate major (tournament) with your ex and break (win) or go with your friends and not break (breaking is a thing in debate tournaments where you proceed to outrounds. it's a good thing)" },
    { type: 'text',    theme: 'fire', question: "question is not important here, you should answer 'that was expected' " },
  ];
  
  
  function currentQuestionText(){ const i=Math.min(state.hitCount-1,QUESTIONS.length-1); const q=QUESTIONS[i]; return (typeof q==='string')?q:(q.question||''); }

  // ---------- 4) Flow ----------
  function resetGame(){
    state.running=false; state.gameOver=false; state.speed=initialSpeed;
    state.distance=0; state.score=0; state.spawnTimer=0;
    state.obstacles.length=0; state.clouds.length=0;
    state.friend.y=groundY; state.friend.vy=0; state.friend.onGround=true;
    state.lives=18; state.hitCount=0;
    setScore(0); setHi(state.hiScore||0); setLives(state.lives);
    hideOverlay(); // Hide any overlays, don't show start overlay
  }
  function startGame(){ hideOverlay(); state.running=true; }
  function showFinalPrize(){ showOverlay('final'); }

  function openQuizForHit(){
    const i = Math.min(state.hitCount - 1, QUESTIONS.length - 1);
    const q = QUESTIONS[i] || { type:'text', theme:'plant', question:'Answer this:' };
    const isRanking = (q.type === 'ranking');
    console.info('[quiz-open]', { index:i, type:q.type, isRanking, theme:q.theme }); // helpful debug
  
    showOverlay('quiz', {
      ranking: isRanking,
      items: isRanking ? q.items : [],
      theme: q.theme || 'plant'
    });
  }

  // tiny screen-shake for juice
  function screenShake(ms = 140, mag = 5) {
    const start = performance.now();
    const orig = canvas.style.transform;
    function tick(t) {
      const p = Math.min(1, (t - start) / ms);
      const dx = (Math.random()*2-1) * mag * (1 - p);
      const dy = (Math.random()*2-1) * mag * (1 - p);
      canvas.style.transform = `translate(${dx}px, ${dy}px)`;
      if (p < 1) requestAnimationFrame(tick);
      else canvas.style.transform = orig;
    }
    requestAnimationFrame(tick);
  }

  function handleHit(){
    screenShake(140, 5);
    const reductions = [-4,-4,-4,-6];
    if (state.hitCount < reductions.length){
      state.lives += reductions[state.hitCount];
      state.hitCount++; setLives(state.lives);
      state.running=false; openQuizForHit(); return;
    }
    state.gameOver=true; state.running=false;
    if (state.score > state.hiScore){ state.hiScore=state.score; setHi(state.hiScore); localStorage.setItem('friend_runner_hiscore', String(state.hiScore)); }
    showOverlay('gameover'); showFinalPrize();
  }

  // ---------- 5) Input ----------
  function jump(){ if(!state.running && !state.gameOver) startGame(); if(state.friend.onGround){ state.friend.vy=jumpVelocity; state.friend.onGround=false; } }
  function handleInput(e){
    const isKey=e.type==='keydown', isTap=(e.type==='mousedown'||e.type==='touchstart');
    if (overlay.classList.contains('show')) return;
    const startOrResume=()=>{ if(!state.running && !state.gameOver){ startGame(); return true; } return false; };
    if(isKey){
      if(e.code==='Space'||e.code==='ArrowUp'){ e.preventDefault(); if(!startOrResume()) jump(); return; }
      if(e.code==='Enter'){ if(state.gameOver) resetGame(); return; }
    }
    if(isTap){ if(!startOrResume()) jump(); }
  }
  window.addEventListener('keydown', handleInput, { passive:false });
  canvas.addEventListener('mousedown', handleInput);
  canvas.addEventListener('touchstart', handleInput, { passive:true });
  
  // Game start button
  document.getElementById('gameStartBtn')?.addEventListener('click', startGame);

  // ---------- 6) Spawning ----------
  function getGap(w,s){ const a=Math.round(w*s + 120*0.9), b=Math.round(a*1.8); return a + Math.random()*(b-a); }
  function spawnObstacleGroup(){
    const small = Math.random()<0.5, sprite= small?imgObstacleSmall:imgObstacleLarge;
    const spriteW= small?102:150, spriteH= small?19:50;
    const unitSrcW = spriteW/3, baseW=unitSrcW, h=spriteH;
    let size=1; if(small && state.speed>=3) size = Math.random()<0.7 ? 1 : 2;
    const combinedWidth = baseW*size;
    state.obstacles.push({ x: canvas.width/DPR+20, y: groundY-h, width: combinedWidth, height:h, size, sprite, baseW, baseSrcW: unitSrcW, gapAfter: getGap(combinedWidth, state.speed) });
  }
  function spawnCloud(){ state.clouds.push({ x: canvas.width/DPR + Math.random()*200, y: 40+Math.random()*80, speed: 0.5+Math.random() }); }

  // ---------- 7) Update ----------
  function update(dtMs){
    if(!state.running) return;
    const d = Math.min(32, dtMs)/16.6667;
    state.distance += state.speed*d; state.score = Math.floor(state.distance/5); setScore(state.score);
    state.speed += 0.0012*d;

    if(state.obstacles.length===0) spawnObstacleGroup();
    else {
      const last = state.obstacles[state.obstacles.length-1];
      const lastEnd = last.x+last.width, W = canvas.width/DPR, gapNeeded = last.gapAfter ?? getGap(last.width, state.speed);
      if(lastEnd < W && lastEnd + gapNeeded < W) spawnObstacleGroup();
    }

    state.spawnTimer -= dtMs; if(state.spawnTimer<=0){ if(Math.random()<0.35) spawnCloud(); state.spawnTimer = 2000 + Math.random()*1000; }

    state.friend.vy += 0.9*d; if(state.friend.vy>20) state.friend.vy=20;
    state.friend.y  += state.friend.vy*d*2.2; if(state.friend.y>=240){ state.friend.y=240; state.friend.vy=0; state.friend.onGround=true; }

    const scroll = state.speed*d*2.2;
    for(let i=state.obstacles.length-1;i>=0;i--){ const o=state.obstacles[i]; o.x -= scroll; if(o.x+o.width<-10) state.obstacles.splice(i,1); }
    for(let i=state.clouds.length-1;i>=0;i--){ const c=state.clouds[i]; c.x -= c.speed*d*2.2; if(c.x<-120) state.clouds.splice(i,1); }

    const padX=10,padTop=8,padBottom=6, fx=state.friend.x+padX, fy=state.friend.y-state.friend.height+padTop, fw=state.friend.width-padX*2, fh=state.friend.height-padTop-padBottom;
    for(const o of state.obstacles){ const hit=(fx<o.x+o.width)&&(fx+fw>o.x)&&(fy<o.y+o.height)&&(fy+fh>o.y); if(hit){ handleHit(); o.x=-9999; break; } }
  }

  // ---------- 8) Draw ----------
  function hsl(h,s,l){ h=(h%360+360)%360; return `hsl(${h}, ${s}%, ${l}%)`; }
  let lastTs = performance.now();
  function drawSky(dt){ const W=canvas.width/DPR, H=canvas.height/DPR, ds=Math.min(0.032, Math.max(0, dt/1000)); state.sky.phase=(state.sky.phase+state.sky.speed*ds)%1; const p=state.sky.phase,t=2*Math.PI, y=0.05*Math.sin(t*p); const c1=hsl(345+8*Math.sin(t*(p+0.00)),60,90), c2=hsl(30+8*Math.sin(t*(p+0.33)),65,86), c3=hsl(210+8*Math.sin(t*(p+0.66)),55,90); const g=ctx.createLinearGradient(0,0,0, H); g.addColorStop(Math.max(0,Math.min(1,0.00+y)),c1); g.addColorStop(Math.max(0,Math.min(1,0.50+y)),c2); g.addColorStop(Math.max(0,Math.min(1,1.00+y)),c3); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); }
  let horizonX=0;
  function drawHorizon(){
    const sp=state.speed*2.2; horizonX-=sp;
    const tileW=imgHorizon.naturalWidth || 1200, tileH=imgHorizon.naturalHeight || 12, y=240-tileH;
    if(horizonX<=-tileW) horizonX+=tileW;
    if(imgHorizon.complete && imgHorizon.naturalWidth > 0) {
      ctx.drawImage(imgHorizon, horizonX, y);
      ctx.drawImage(imgHorizon, horizonX + tileW, y);
    } else {
      ctx.fillStyle='#444'; ctx.fillRect(0,240-2,canvas.width/DPR,2);
    }
  }
  function drawClouds(){
    for(const c of state.clouds) {
      if(imgCloud.complete && imgCloud.naturalWidth > 0) {
        ctx.drawImage(imgCloud, c.x, c.y, 52, 24);
      }
    }
  }
  function drawFriend(){
    const f=state.friend;
    try {
      if(friendImg.naturalWidth > 0) {
        ctx.drawImage(friendImg, f.x, f.y-f.height, f.width, f.height);
      } else {
        ctx.fillStyle='#1976d2'; ctx.fillRect(f.x, f.y-f.height, f.width, f.height);
      }
    } catch(err) {
      console.error('drawFriend error', err);
      ctx.fillStyle='#1976d2'; ctx.fillRect(f.x, f.y-f.height, f.width, f.height);
    }
  }
  function drawObstacles(){
    for(const o of state.obstacles){
      if(o.sprite && o.sprite.complete && o.sprite.naturalWidth > 0) {
        if(o.size > 1) {
          let tileX = o.x;
          for(let i = 0; i < o.size; i++) {
            ctx.drawImage(o.sprite, 0, 0, o.baseSrcW, o.sprite.naturalHeight, tileX, o.y, o.baseW, o.height);
            tileX += o.baseW;
          }
        } else {
          ctx.drawImage(o.sprite, 0, 0, o.baseSrcW, o.sprite.naturalHeight, o.x, o.y, o.baseW, o.height);
        }
      } else {
        ctx.fillStyle='#2d2d2d';
        if(o.size>1){ let x=o.x; for(let i=0;i<o.size;i++){ ctx.fillRect(x,o.y,o.baseW,o.height); x+=o.baseW; } }
        else { ctx.fillRect(o.x,o.y,o.width,o.height); }
      }
    }
  }

  // ---------- 9) Main loop ----------
  function loop(ts){ 
    try {
      const dt=ts-lastTs; lastTs=ts; 
      drawSky(dt); 
      drawClouds(); 
      drawHorizon(); 
      drawObstacles(); 
      drawFriend(); 
      update(dt); 
    } catch(err) {
      console.error('Game loop error:', err);
    }
    requestAnimationFrame(loop); 
  }
  
  // Debug: Check if canvas is properly initialized
  console.log('Canvas:', canvas);
  console.log('Canvas context:', ctx);
  console.log('Canvas dimensions:', canvas.width, 'x', canvas.height);
  console.log('DPR:', DPR);
  
  // Test: Draw a simple rectangle to verify canvas is working
  ctx.fillStyle = 'red';
  ctx.fillRect(10, 10, 50, 50);
  console.log('Test rectangle drawn');
  
  resetGame(); 
  requestAnimationFrame(loop);

  window.addEventListener('beforeunload', () => {
    if (state.score > state.hiScore) localStorage.setItem('friend_runner_hiscore', String(state.score));
  });

  setTimeout(()=>{ if(state.obstacles.length===0){ const h=19, w=102/3; state.obstacles.push({ x: canvas.width/DPR-80, y: 240-h, width:w, height:h, size:1, baseW:w, baseSrcW:w, sprite: imgObstacleSmall }); } },600);
})();

def build(bp):
    h = bp.head("Mock speaking test", "A Cambridge-style speaking test for two candidates in four parts, with teacher lines in our own wording, timers and a practice sheet. B2 First and C1 Advanced.", "mock")
    h += '''<nav class="crumbs" aria-label="Breadcrumb"><a href="/">WaffleBrain</a> / <a href="/cambridge/">Cambridge practice</a> / Mock test</nav>
''' + bp.partnav("mock") + '''<h1>Cambridge-style mock speaking test</h1>
<p class="lede">Run a full practice speaking test for a pair of candidates: interview, long turns, collaborative task and discussion, in order, with timers. Task and question choice is random; the link reopens the same test.</p>
<div class="toolbar no-print">
<div class="modebar">
  <div class="seg" role="group" aria-label="Exam level">
    <button type="button" class="seg-btn" data-level="b2" aria-pressed="true">B2 First</button>
    <button type="button" class="seg-btn" data-level="c1" aria-pressed="false">C1 Advanced</button>
  </div>
  <div class="seg" role="group" aria-label="Practice mode">
    <button type="button" class="seg-btn" data-mode="exam" aria-pressed="true">Exam practice</button>
    <button type="button" class="seg-btn" data-mode="guided" aria-pressed="false">Guided practice</button>
  </div>
</div>
<div class="lab-controls mock-setup">
  <label for="cand-a">Candidate A <input class="field" id="cand-a" type="text" maxlength="24" placeholder="Candidate A"></label>
  <label for="cand-b">Candidate B <input class="field" id="cand-b" type="text" maxlength="24" placeholder="Candidate B"></label>
  <button type="button" class="btn primary" id="build-btn">New mock test</button>
  <button type="button" class="btn ghost" id="sound-btn" aria-pressed="false">Sound: off</button>
</div>
</div>
<p class="lab-note" id="mock-intro">Choose the level, type two names if you like, then press &ldquo;New mock test&rdquo;. Use the arrows to move between steps and the timer buttons to time each step.</p>

<div id="mock-body" hidden>
<ol class="phase-steps no-print" id="part-strip" aria-label="Parts of the test">
  <li data-p="1">Part 1</li><li data-p="2">Part 2</li><li data-p="3">Part 3</li><li data-p="4">Part 4</li><li data-p="5">Practice sheet</li>
</ol>
<div class="present-host">
<section class="present-wrap" id="stage" aria-labelledby="step-title">
  <header>
    <p class="eyebrow" id="step-count">Step 1</p>
    <h2 id="step-title">Part 1</h2>
  </header>
  <div class="timer" id="timer" data-timer aria-label="Timer for this step">
    <div class="timer-read"><span class="timer-time" id="time" aria-hidden="true">0:00</span><span class="timer-mode" id="phase-label">Ready</span></div>
    <div class="timer-bar" aria-hidden="true"><span id="bar"></span></div>
    <div class="timer-controls" role="group" aria-label="Timer">
      <button type="button" class="btn primary" id="start-btn">Start timer</button>
      <button type="button" class="btn" id="pause-btn" disabled>Pause</button>
      <button type="button" class="btn" id="reset-btn">Reset timer</button>
      <button type="button" class="btn" id="present-btn">Full screen</button>
    </div>
    <p class="timer-status sr-live" id="status"></p>
    <p class="visually-hidden" id="announce" role="status" aria-live="polite"></p>
  </div>
  <p class="timer-note" id="timer-help"></p>
  <div class="nav-group mock-nav" role="group" aria-label="Move between steps">
    <button type="button" class="btn nav-btn" id="prev-step"><span aria-hidden="true">&larr;</span> <span class="nb-text">Back</span></button>
    <button type="button" class="btn nav-btn primary" id="next-step"><span class="nb-text">Next</span> <span aria-hidden="true">&rarr;</span></button>
  </div>

  <section class="mock-part" data-for="p1" aria-label="Part 1">
    <p class="script"><span class="label">Teacher can say</span> Welcome, both of you. Please tell me your names. Then I will ask each of you a few questions about yourselves.</p>
    <h3><span data-name="a">A</span></h3><p class="hint-line" id="p1-opener-a"></p><ol class="qlist" id="p1-a"></ol>
    <h3><span data-name="b">B</span></h3><p class="hint-line" id="p1-opener-b"></p><ol class="qlist" id="p1-b"></ol>
    <p class="lab-note">Ask one or two questions to each candidate in turn. Keep the questions personal, and move on after a short developed answer. These are practice questions in our own wording.</p>
    <details class="guided"><summary>Useful language for the candidates</summary><ul><li>Answer, then give a reason or an example.</li><li>For example, ... / The main reason is ... / Let me think ...</li></ul></details>
  </section>

  <section class="mock-part" data-for="p2a p2ac p2b p2bc" aria-label="Part 2">
    <p class="eyebrow" id="p2-who"></p>
    <p class="script"><span class="label">Teacher can say</span> <span id="p2-line"></span></p>
    <div class="written-q" id="p2-written"></div>
    <div class="p2-photos" id="p2-photos"></div>
    <p class="small">Same task on the live practice page: <a id="p2-link" href="/cambridge/b2-first-speaking-part-2/" target="_blank" rel="noopener">open it in a new tab</a>.</p>
    <div class="guided guided-box"><details><summary>Plan for the long turn</summary><ol class="qlist" id="p2-plan"></ol></details><details><summary>Useful language</summary><div class="expr" id="p2-expr"></div></details></div>
  </section>

  <section class="mock-part" data-for="p3r p3d p3x" aria-label="Part 3">
    <p class="script"><span class="label">Teacher can say</span> <span id="p3-line"></span></p>
    <div class="ring" id="ring" role="group" aria-label="Discussion question and five ideas"></div>
    <p class="decision-q" id="p3-decision" hidden></p>
    <p class="small">Same task on the live practice page: <a id="p3-link" href="/cambridge/b2-first-speaking-part-3/" target="_blank" rel="noopener">open it in a new tab</a>.</p>
    <div class="guided guided-box"><details><summary>Interacting with your partner</summary><ul id="p3-hints"></ul></details><details><summary>Useful language</summary><div class="expr" id="p3-lang"></div></details></div>
  </section>

  <section class="mock-part" data-for="p4" aria-label="Part 4">
    <p class="script"><span class="label">Teacher can say</span> Let's widen the discussion. I will ask some bigger questions about the same topic.</p>
    <p class="theme-note">Linked to Part 3: <span id="p4-theme"></span></p>
    <ol class="qlist" id="p4-q"></ol>
    <p class="lab-note">Ask a question to one candidate, then invite the other to join in. You do not have to use every question.</p>
    <div class="guided guided-box"><details><summary>Useful language</summary><div class="expr" id="p4-lang"></div></details></div>
  </section>

  <section class="mock-part" data-for="sheet" aria-label="Practice sheet">
    <p class="lab-note">An informal sheet for your own feedback on a 0 to 5 scale, using four simplified areas of speaking (at C1, Cambridge scores grammar and vocabulary separately). It is not an official mark or a prediction of an exam result. Check Cambridge's own assessment scales for exact descriptors.</p>
    <ul class="qlist"><li>Part 2, <span id="sum-p2a"></span></li><li>Part 2, <span id="sum-p2b"></span></li><li>Part 3: <span id="sum-p3"></span></li><li>Part 4: <span id="sum-p4"></span></li></ul>
    <table class="sheet" id="sheet"><thead><tr><th>Area</th><th><span data-name="a">A</span></th><th><span data-name="b">B</span></th></tr></thead><tbody></tbody></table>
    <h3>Notes</h3>
    <label for="notes-a">Notes for <span data-name="a">A</span></label><textarea class="field" id="notes-a"></textarea>
    <label for="notes-b">Notes for <span data-name="b">B</span></label><textarea class="field" id="notes-b"></textarea>
    <div class="lab-controls no-print"><button type="button" class="btn" id="print-btn">Print this sheet</button></div>
  </section>
</section>
</div>

<section class="not-in-present no-print" aria-labelledby="share-h">
  <h2 id="share-h">Reopen this mock test</h2>
  <p class="lab-note" id="total-note"></p>
  <div class="lab-controls">
    <input class="field link-box" id="mock-link" type="text" readonly aria-label="Mock test link">
    <button type="button" class="btn" id="copy-mock">Copy link</button>
    <span class="sr-live" id="copy-status" role="status" aria-live="polite"></span>
  </div>
  <p class="small">Keys (letters only): N next step &middot; B back &middot; S start or pause timer &middot; R reset timer &middot; F full screen &middot; G guided practice on or off.</p>
  <p class="small">Part 2 photographs are original AI-generated illustrations. ''' + bp.ACK_IMG + '''</p>
</section>
</div>
'''
    h += bp.foot(["/cambridge/practice/practice-lib.js", "/cambridge/practice/mock/mock.js"], ack=bp.ACK_TEXT + " " + bp.ACK_IMG)
    bp.write("mock/index.html", h)

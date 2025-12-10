// App JS for gym logger (separated file)
const LS_WORKOUTS = 'gym_workouts_v1';
const LS_PHOTOS = 'gym_photos_v1';

// DOM
const inputExercise = document.getElementById('inputExercise');
const inputWeight = document.getElementById('inputWeight');
const inputReps = document.getElementById('inputReps');
const inputDate = document.getElementById('inputDate');
const calcVolume = document.getElementById('calcVolume');
const saveBtn = document.getElementById('saveBtn');
const resetFormBtn = document.getElementById('resetForm');
const historyBody = document.getElementById('historyBody');
const filterStart = document.getElementById('filterStart');
const filterEnd = document.getElementById('filterEnd');
const clearFilters = document.getElementById('clearFilters');
const selectExerciseForChart = document.getElementById('selectExerciseForChart');
const refreshChart = document.getElementById('refreshChart');
const canvas = document.getElementById('progressChart');
const restDuration = document.getElementById('restDuration');
const timerDisplay = document.getElementById('timerDisplay');
const startTimerBtn = document.getElementById('startTimer');
const resetTimerBtn = document.getElementById('resetTimer');
const photoFile = document.getElementById('photoFile');
const photoNote = document.getElementById('photoNote');
const uploadPhoto = document.getElementById('uploadPhoto');
const gallery = document.getElementById('gallery');
const photoModal = document.getElementById('photoModal');
const modalImg = document.getElementById('modalImg');
const modalMeta = document.getElementById('modalMeta');

let workouts = [];
let photos = [];
let editingId = null;
let timer = {seconds: parseInt(restDuration.value || 60,10), remaining: 0, running:false, interval:null};

// Utils
function readWorkouts(){ try{ workouts = JSON.parse(localStorage.getItem(LS_WORKOUTS) || '[]'); }catch(e){ workouts=[]; } }
function saveWorkouts(){ try{ localStorage.setItem(LS_WORKOUTS, JSON.stringify(workouts)); }catch(e){ alert('Gagal menyimpan latihan: storage penuh?'); } }
function readPhotos(){ try{ photos = JSON.parse(localStorage.getItem(LS_PHOTOS) || '[]'); }catch(e){ photos=[]; } }
function savePhotos(){ try{ localStorage.setItem(LS_PHOTOS, JSON.stringify(photos)); }catch(e){ alert('Gagal menyimpan foto: kapasitas storage browser mungkin penuh. Hapus beberapa foto atau kurangi resolusi.'); } }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
function fmtDate(d){ if(!d) return ''; const dt = new Date(d); return dt.toLocaleDateString(); }

// Form
function updateVolumePreview(){ const w = parseFloat(inputWeight.value) || 0; const r = parseInt(inputReps.value) || 0; calcVolume.textContent = (w * r) || 0; }
inputWeight.addEventListener('input', updateVolumePreview); inputReps.addEventListener('input', updateVolumePreview);
inputExercise.addEventListener('change', ()=>{ autofillLastWeight(); }); inputExercise.addEventListener('blur', ()=>{ autofillLastWeight(); });

function autofillLastWeight(){ const ex = inputExercise.value && inputExercise.value.trim(); if(!ex) return; const found = workouts.slice().reverse().find(w=>w.exercise.toLowerCase() === ex.toLowerCase()); if(found){ inputWeight.value = found.weight; updateVolumePreview(); } }

function clearForm(){ inputExercise.value=''; inputWeight.value=''; inputReps.value=''; inputDate.value=''; calcVolume.textContent='0'; editingId=null; saveBtn.textContent='Simpan'; }
resetFormBtn.addEventListener('click', (e)=>{ e.preventDefault(); clearForm(); });

saveBtn.addEventListener('click', (e)=>{ e.preventDefault(); const ex = (inputExercise.value||'').trim(); if(!ex){ alert('Masukkan nama exercise'); inputExercise.focus(); return; } const weight = parseFloat(inputWeight.value) || 0; const reps = parseInt(inputReps.value) || 0; const date = inputDate.value || (new Date()).toISOString().slice(0,10); const volume = weight * reps; if(editingId){ const idx = workouts.findIndex(w=>w.id===editingId); if(idx!==-1){ workouts[idx] = { ...workouts[idx], exercise:ex, weight, reps, date, volume }; saveWorkouts(); } } else { workouts.push({ id: uid(), exercise: ex, weight, reps, date, volume }); saveWorkouts(); } clearForm(); renderAll(); });

// Render
function renderWorkouts(){ historyBody.innerHTML=''; const start = filterStart.value; const end = filterEnd.value; const rows = workouts.slice().sort((a,b)=>new Date(b.date)-new Date(a.date)); for(const w of rows){ if(start && new Date(w.date) < new Date(start)) continue; if(end && new Date(w.date) > new Date(end)) continue; const tr = document.createElement('tr'); tr.innerHTML = `<td>${fmtDate(w.date)}</td><td>${escapeHtml(w.exercise)}</td><td>${w.weight}</td><td>${w.reps}</td><td>${w.volume}</td><td>
          <button data-id="${w.id}" class="btn-edit" style="margin-right:6px;padding:6px 8px;border-radius:8px;background:#444;color:#fff">Edit</button>
          <button data-id="${w.id}" class="btn-del" style="padding:6px 8px;border-radius:8px;background:var(--del);color:#fff">Hapus</button>
        </td>`; historyBody.appendChild(tr); }
  document.querySelectorAll('.btn-edit').forEach(b=>b.addEventListener('click', e=>{ const id=e.currentTarget.dataset.id; editWorkout(id); }));
  document.querySelectorAll('.btn-del').forEach(b=>b.addEventListener('click', e=>{ const id=e.currentTarget.dataset.id; if(confirm('Hapus entri ini?')){ deleteWorkout(id); } })); }

function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function editWorkout(id){ const w = workouts.find(x=>x.id===id); if(!w) return; editingId = id; inputExercise.value = w.exercise; inputWeight.value = w.weight; inputReps.value = w.reps; inputDate.value = w.date; updateVolumePreview(); saveBtn.textContent='Update'; window.scrollTo({top:0,behavior:'smooth'}); }
function deleteWorkout(id){ workouts = workouts.filter(w=>w.id!==id); saveWorkouts(); renderAll(); }
filterStart.addEventListener('change', renderWorkouts); filterEnd.addEventListener('change', renderWorkouts); clearFilters.addEventListener('click', ()=>{ filterStart.value=''; filterEnd.value=''; renderWorkouts(); });

// Chart
function buildChartData(exercise){ const items = workouts.filter(w=>w.exercise.toLowerCase() === exercise.toLowerCase()).slice().sort((a,b)=>new Date(a.date)-new Date(b.date)); const map = {}; for(const it of items){ map[it.date] = (map[it.date] || 0) + (Number(it.volume) || 0); } const labels = Object.keys(map).sort((a,b)=>new Date(a)-new Date(b)); const values = labels.map(d=>map[d]); return {labels, values}; }

function drawChart(labels, values){ const ctx = canvas.getContext('2d'); const ratio = window.devicePixelRatio || 1; const w = canvas.clientWidth || 320; const h = canvas.clientHeight || 160; canvas.width = w * ratio; canvas.height = h * ratio; ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,w,h); ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(0,0,w,h); if(!labels.length){ ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='14px Roboto'; ctx.fillText('Tidak ada data untuk exercise ini.',10,30); return; } const padding = {l:30,r:12,t:12,b:30}; const plotW = w - padding.l - padding.r; const plotH = h - padding.t - padding.b; const maxV = Math.max(...values) || 1; const minV = 0; ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth=1; const gridLines = 4; for(let i=0;i<=gridLines;i++){ const y = padding.t + i*(plotH/gridLines); ctx.beginPath(); ctx.moveTo(padding.l,y); ctx.lineTo(padding.l+plotW,y); ctx.stroke(); } ctx.fillStyle='rgba(255,255,255,0.7)'; ctx.font='11px Roboto'; const step = Math.max(1, Math.ceil(labels.length / 4)); const points = labels.map((lab,i)=>{ const x = padding.l + (i/(labels.length-1 || 1))*plotW; const y = padding.t + (1 - ((values[i]-minV)/(maxV-minV || 1)))*plotH; return {x,y}; }); ctx.beginPath(); ctx.lineWidth=2; ctx.strokeStyle='rgba(255,132,124,0.95)'; for(let i=0;i<points.length;i++){ const p=points[i]; if(i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y); } ctx.stroke(); ctx.lineTo(padding.l+plotW, padding.t+plotH); ctx.lineTo(padding.l, padding.t+plotH); ctx.closePath(); const grad = ctx.createLinearGradient(0,padding.t,0,padding.t+plotH); grad.addColorStop(0,'rgba(255,132,124,0.15)'); grad.addColorStop(1,'rgba(255,132,124,0.02)'); ctx.fillStyle = grad; ctx.fill(); ctx.fillStyle='rgba(255,255,255,0.95)'; for(let i=0;i<points.length;i++){ const p=points[i]; ctx.beginPath(); ctx.arc(p.x,p.y,3,0,Math.PI*2); ctx.fill(); if(i%step===0){ ctx.fillStyle='rgba(255,255,255,0.75)'; ctx.fillText(labels[i], p.x-20, padding.t+plotH+18); ctx.fillStyle='rgba(255,255,255,0.95)'; } } ctx.fillStyle='rgba(255,255,255,0.7)'; ctx.font='11px Roboto'; ctx.fillText(maxV.toString(), 2, padding.t+10); }

function populateExerciseSelect(){ selectExerciseForChart.innerHTML = '<option value="">-- Pilih Exercise --</option>'; const names = Array.from(new Set(workouts.map(w=>w.exercise))).sort((a,b)=>a.localeCompare(b)); for(const n of names){ const opt = document.createElement('option'); opt.value=n; opt.textContent=n; selectExerciseForChart.appendChild(opt); } }
refreshChart.addEventListener('click', ()=>{ updateChart(); }); selectExerciseForChart.addEventListener('change', ()=>{ updateChart(); });
function updateChart(){ const ex = selectExerciseForChart.value; if(!ex){ const ctx = canvas.getContext('2d'); ctx.clearRect(0,0,canvas.width,canvas.height); ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='14px Roboto'; ctx.fillText('Pilih exercise untuk melihat progres.',10,30); return; } const {labels,values} = buildChartData(ex); drawChart(labels, values); }

// Photos with client-side resize
function resizeImageFile(file, maxDim=1024, quality=0.75){ return new Promise((resolve,reject)=>{
  const reader = new FileReader(); reader.onload = function(ev){ const img = new Image(); img.onload = function(){ let width = img.width; let height = img.height; const max = Math.max(width,height); let scale = 1; if(max > maxDim) scale = maxDim / max; const canvas = document.createElement('canvas'); canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale); const ctx = canvas.getContext('2d'); ctx.drawImage(img,0,0,canvas.width,canvas.height); try{ const dataUrl = canvas.toDataURL('image/jpeg', quality); resolve(dataUrl); }catch(e){ reject(e); } }; img.onerror = reject; img.src = ev.target.result; }; reader.onerror = reject; reader.readAsDataURL(file); }); }

uploadPhoto.addEventListener('click', async ()=>{
  const file = photoFile.files[0]; if(!file){ alert('Pilih file foto dulu'); return; }
  if(!file.type.startsWith('image/')){ alert('File bukan gambar'); return; }
  const note = photoNote.value || '';
  try{
    // resize to limit storage usage
    const data = await resizeImageFile(file, 1024, 0.75);
    savePhotoData(data, note);
    photoFile.value=''; photoNote.value='';
  }catch(e){ alert('Gagal memproses gambar: '+ (e.message||e)); }
});

function savePhotoData(dataUrl, note){ const obj={ id:uid(), date:(new Date()).toISOString().slice(0,10), note, data:dataUrl }; photos.unshift(obj); try{ savePhotos(); renderGallery(); }catch(e){ photos.shift(); alert('Gagal menyimpan foto setelah resize.'); } }

function renderGallery(){
  gallery.innerHTML = '';
  const list = photos.slice().sort((a,b)=> new Date(b.date)-new Date(a.date));
  for(const p of list){
    const wrap = document.createElement('div'); wrap.className = 'gallery-item';
    wrap.style.height = '80px';
    const img = document.createElement('img'); img.src = p.data; img.alt = p.note || p.date; img.title = p.note || p.date; img.dataset.id = p.id;
    img.addEventListener('click', ()=>{ openModal(p); });
    const del = document.createElement('button'); del.className = 'del-btn'; del.title = 'Hapus foto'; del.innerHTML = '&times;';
    del.addEventListener('click', (e)=>{ e.stopPropagation(); if(confirm('Hapus foto ini?')) deletePhoto(p.id); });
    const meta = document.createElement('div'); meta.className = 'meta'; meta.textContent = `${fmtDate(p.date)}` + (p.note? ' • '+p.note: '');
    wrap.appendChild(img);
    wrap.appendChild(del);
    wrap.appendChild(meta);
    gallery.appendChild(wrap);
  }
}

function deletePhoto(id){ const idx = photos.findIndex(p=>p.id===id); if(idx===-1) return; photos.splice(idx,1); try{ savePhotos(); renderGallery(); }catch(e){ alert('Gagal menghapus foto'); } }
function openModal(p){ modalImg.src = p.data; modalMeta.textContent = `${fmtDate(p.date)} — ${p.note || ''}`; photoModal.style.display = 'flex'; }
photoModal.addEventListener('click', (e)=>{ if(e.target === photoModal) photoModal.style.display='none'; });

// Timer
function formatMMSS(sec){ const m = Math.floor(sec/60); const s = sec%60; return String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0'); }
function startTimer(){ if(timer.running) return; timer.seconds = parseInt(restDuration.value || 60,10); timer.remaining = timer.seconds; timer.running = true; startTimerBtn.textContent='Jeda'; timer.interval = setInterval(()=>{ timer.remaining--; timerDisplay.textContent = formatMMSS(timer.remaining); if(timer.remaining<=0){ clearInterval(timer.interval); timer.running=false; startTimerBtn.textContent='Mulai'; playBeep(); } },1000); }
function pauseTimer(){ if(!timer.running) return; clearInterval(timer.interval); timer.running=false; startTimerBtn.textContent='Mulai'; }
function resetTimer(){ clearInterval(timer.interval); timer.running=false; timer.seconds = parseInt(restDuration.value || 60,10); timer.remaining = timer.seconds; timerDisplay.textContent = formatMMSS(timer.seconds); startTimerBtn.textContent='Mulai'; }
function playBeep(){ try{ const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type='sine'; o.frequency.value=800; g.gain.value=0.1; o.connect(g); g.connect(ctx.destination); o.start(); setTimeout(()=>{ o.stop(); ctx.close(); },300); }catch(e){} }
startTimerBtn.addEventListener('click', ()=>{ if(timer.running) pauseTimer(); else startTimer(); }); resetTimerBtn.addEventListener('click', resetTimer);

// Init + render
function renderAll(){ readWorkouts(); readPhotos(); renderWorkouts(); populateExerciseSelect(); renderGallery(); updateChart(); }
(function init(){ readWorkouts(); readPhotos(); inputDate.value = (new Date()).toISOString().slice(0,10); timer.seconds = parseInt(restDuration.value || 60,10); timer.remaining = timer.seconds; timerDisplay.textContent = formatMMSS(timer.seconds); renderAll(); // register service worker
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').then(()=>{ console.log('SW registered'); }).catch(()=>{}); }
})();

// bottom nav: wire data-target buttons and active state
function updateNavActive(){ const hash = (location.hash || '').replace('#',''); document.querySelectorAll('.nav-btn').forEach(b=>{ const target = b.getAttribute('data-target'); if(target && target === hash) b.classList.add('active'); else b.classList.remove('active'); }); }
document.addEventListener('click', (e)=>{
  const b = e.target.closest && e.target.closest('.nav-btn'); if(!b) return; const t = b.getAttribute('data-target'); if(t){ location.hash = t; const el = document.getElementById(t); if(el) el.scrollIntoView({behavior:'smooth', block:'start'}); updateNavActive(); }
});
window.addEventListener('hashchange', ()=>{ updateNavActive(); });
// initial highlight
setTimeout(updateNavActive,200);

// Export / Import handlers
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importFile = document.getElementById('importFile');

function exportAllData(){
  const payload = { workouts: workouts, photos: photos, exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `gym-backup-${(new Date()).toISOString().slice(0,19).replace(/[:T]/g,'-')}.json`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function importDataFile(file){
  const reader = new FileReader(); reader.onload = function(e){ try{ const obj = JSON.parse(e.target.result); if(!obj || (!Array.isArray(obj.workouts) && !Array.isArray(obj.photos))){ alert('File tidak berisi data yang valid'); return; } // backup current
      const backupKey = 'gym_backup_before_import_'+Date.now();
      localStorage.setItem(backupKey, JSON.stringify({workouts,photos}));
      if(confirm('Replace current data with imported data? Current data will be backed up in localStorage key: '+backupKey)){
        workouts = Array.isArray(obj.workouts) ? obj.workouts : [];
        photos = Array.isArray(obj.photos) ? obj.photos : [];
        saveWorkouts(); savePhotos(); renderAll(); alert('Import selesai');
      } else {
        alert('Import dibatalkan. Backup disimpan dengan key: '+backupKey);
      }
    }catch(err){ alert('Gagal membaca file: '+err.message); } };
  reader.onerror = function(){ alert('Gagal membaca file'); };
  reader.readAsText(file);
}

if(exportBtn){ exportBtn.addEventListener('click', exportAllData); }
if(importBtn && importFile){ importBtn.addEventListener('click', ()=>importFile.click()); importFile.addEventListener('change', (e)=>{ const f = e.target.files[0]; if(f) importDataFile(f); importFile.value=''; }); }

window.addEventListener('resize', ()=>{ updateChart(); });
window.__gym = { work:workouts, photos };

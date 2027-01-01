// 読み込まれたこのファイルの中身。内容が前回と変わったら「更新」とみなす(番号の書き換えは不要)
const SOURCE = document.currentScript ? document.currentScript.textContent : '';
const elem = document.documentElement;

let wmap = [];
let i, j;
let stage = 5;
let men = 1;
let tyu = 0;
let over = 0;
let sei = 0, mis = 0, hus = 0, kon = 0, total = 0, high = 1, high2 = 1;
let tb = 0;
let timerId;
let clickok = true;
let clmax = 4, clnum = 0, clsub = 1;
let remainMSec, remainSec = 50;
let unlimi = 0;
let ini = 1;

// ===== 難易度の調整値 =====
const HP_START = 40;        // 開始時のHP
const HP_MAX = 50;          // HPの上限
const POINT_SAFE = 2;       // 正解1つの点数
const POINT_MISS = 3;       // 未選択1つの減点
const POINT_WRONG = 4;      // 不正解1つの減点
const PERFECT_BONUS = 5;    // パーフェクトで回復するHP
const FACE_BONUS = 10;      // 面が上がるときに回復するHP
const SAFE_MIN = 3;         // 正解マスがこの数より少ない盤面は作り直す
const STAGES = 3;           // 1つの面のステージ数
// 基本の制限時間は同じ面の3ステージで共通。マス数×TIME_CELL + 数字の種類数×TIME_KIND + TIME_BASE で決める
const TIME_CELL = 1.4;      // 1マスあたりの秒数
const TIME_KIND = 15;       // 登場する数字1種類あたりの秒数
const TIME_BASE = -5;       // 全体の調整(1面が60秒になるように)
const TIME_UNIT = 5;        // 制限時間をこの秒数きざみに丸める
let gims = [];              // 現在のステージに出る特殊マスの種類(h:反転 j:ジャンプ l:ループ)。吸収は常に出る
let inner = false;          // 内側にも特殊マスを置くか
total = HP_START;
const STAGE_WIDE = 34;       // 盤面の1辺がこれ(30面)を超えたら、表示時間と選択枠の太さを30面と同じ割合に抑える
let typed = '';             // タイトル画面で入力中の面(例 12-2)
let record = true;          // 最高到達を記録するか(面を指定して始めたときは記録しない)
let retry = false;          // 点数がマイナスで、同じステージをもう一度遊ぶか
let limitSec = 0;           // 現在の盤面の基本の制限時間(秒)
let carry = 0;              // 同じ面の前のステージから繰り越した秒数(もう一度挑戦では変わらない)
let left = 0;               // 今のステージを終えたときの残り秒数
let deadline = 0;           // 時間切れになる時刻

let obj = [];
for(i=0; i<stage+2; i++){
  obj[i] = [];
  for(j=0; j<stage+2; j++){
    obj[i][j] = '';
  }
}
let num = [];
for(i=0; i<stage+2; i++){
  num[i] = [];
  for(j=0; j<stage+2; j++){
    num[i][j] = 0;
  }
}
let exp = [];
for(i=0; i<stage+2; i++){
  exp[i] = [];
  for(j=0; j<stage+2; j++){
    exp[i][j] = 0;
  }
}
console.log(num);


document.addEventListener('contextmenu', (event) => {
    event.preventDefault(); 
    
});

// PCのトラックパッドによるピンチイン・ピンチアウト（ズーム）を禁止する
document.addEventListener('wheel', (event) => {
  // ctrlKey が true の場合は、ピンチ操作または Ctrl+ホイールによるズーム操作
  if (event.ctrlKey) {
    event.preventDefault();
  }
}, { passive: false }); // preventDefaultを有効にするために passive: false が必須

function openFullscreen() {
  if (elem.requestFullscreen) {
    elem.requestFullscreen();
  } else if (elem.mozRequestFullScreen) { // Firefox
    elem.mozRequestFullScreen();
  } else if (elem.webkitRequestFullscreen) { // Chrome, Safari, Opera
    elem.webkitRequestFullscreen();
  } else if (elem.msRequestFullscreen) { // IE/Edge
    elem.msRequestFullscreen();
  }
}

function closeFullscreen() {
  if (document.exitFullscreen) {
    document.exitFullscreen();
  } else if (document.mozCancelFullScreen) { // Firefox
    document.mozCancelFullScreen();
  } else if (document.webkitExitFullscreen) { // Chrome, Safari, Opera
    document.webkitExitFullscreen();
  } else if (document.msExitFullscreen) { // IE/Edge
    document.msExitFullscreen();
  }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// script.js が前に遊んだときから更新されていたら、最高到達を消す
function checkVersion() {
  if(!SOURCE) return; // 中身を読めない開き方(ファイルを直接開いたときなど)では判定しない
  let hash = 0;
  for(const c of SOURCE) hash = (hash*31 + c.codePointAt(0)) | 0;
  const version = SOURCE.length + ':' + hash;
  if(localStorage.getItem('neumann_version') === version) return;
  for(const key of ['highScore', 'highScore-sub', 'highScore-s', 'highScore-s-sub']) localStorage.removeItem(key);
  localStorage.setItem('neumann_version', version);
}

// 盤面に登場する数字の種類数(2から「盤面の半分+1」まで。最大は2～9の8種類)
function numberKinds() {
  return Math.min(8, Math.floor(stage/2));
}

// このステージに出す特殊マスの種類を決める
//   x-1 吸収のみ(外枠と内側)
//   x-2 吸収、ループ、反転(外枠だけ)
//   x-3 すべて(外枠と内側)
function chooseGimmicks() {
  inner = clsub != 2;
  if(clsub == 1) gims = [];
  else gims = clsub == 2 ? ['l', 'h'] : ['h', 'j', 'l'];
}

// 盤面の中身(num)を決める
function generate() {
  let random;
  const han = gims.includes('h'), jump = gims.includes('j'), loop = gims.includes('l');
  const outer = han || loop;         // 外枠に吸収以外を置くか
  const wallMax = 2 + han + loop;    // 外枠の割合は 吸収2:反転1:ループ1
  wmap = [];
  num.length = 0;
  exp.length = 0;
  for(i=0; i<stage+2; i++){
    num[i] = [];
    exp[i] = [];
    for(j=0; j<stage+2; j++){
      num[i][j] = 0;
      exp[i][j] = 0;
    }
  }

  // 上の壁
  for(i=0; i<stage; i++){
    random = outer ? Math.floor(Math.random() * wallMax) : -1;
    num[0][i+1] = 'k';
    if(random == 0 && han) num[0][i+1] = 'h';
    else if(random == (han ? 1 : 0) && loop) num[0][i+1] = 'l';
    wmap.push(num[0][i+1] == 'l' ? 1 : 0);
  }

  for(i=0; i<stage; i++){
    // 左の壁
    random = outer ? Math.floor(Math.random() * wallMax) : -1;
    num[i+1][0] = 'k';
    if(random == 0 && han) num[i+1][0] = 'h';
    else if(random == (han ? 1 : 0) && loop) num[i+1][0] = 'l';
    wmap.push(num[i+1][0] == 'l' ? 1 : 0);

    // 内側のマス
    for(j=0; j<stage; j++){
      let special = '';
      if(inner && Math.floor(Math.random() * 10) > 7){
        // 内側の割合は 吸収1:反転2:ジャンプ2
        random = Math.floor(Math.random() * (1 + han*2 + jump*2));
        if(random == 0) special = 'k';
        else if(han && random <= 2) special = 'h';
        else special = 'j';
      }
      if(special){
        num[i+1][j+1] = special;
      }
      else if(Math.floor(Math.random() * 5) >= 3){
        num[i+1][j+1] = 0;
      }
      else{
        // 数字は2から「盤面の半分+1」まで(最大9)を同じ確率で選ぶ
        random = Math.floor(Math.random() * numberKinds());
        num[i+1][j+1] = random + 2;
      }
    }

    // 右の壁(左がループなら右もループ)
    random = outer ? Math.floor(Math.random() * 3) : -1;
    num[i+1][stage+1] = 'k';
    if(wmap[i+stage] == 1) num[i+1][stage+1] = 'l';
    else if(random == 0 && han) num[i+1][stage+1] = 'h';
  }

  // 下の壁(上がループなら下もループ)
  for(i=0; i<stage; i++){
    random = outer ? Math.floor(Math.random() * 3) : -1;
    num[stage+1][i+1] = 'k';
    if(wmap[i] == 1) num[stage+1][i+1] = 'l';
    else if(random == 0 && han) num[stage+1][i+1] = 'h';
  }
}

// 正解マス(爆発しないマス)の数
function countSafe() {
  let cnt = 0;
  for(let y=1; y<=stage; y++){
    for(let x=1; x<=stage; x++){
      if(Number.isInteger(num[y][x]) && exp[y][x] == 0) cnt++;
    }
  }
  return cnt;
}

// 面ごとの基本の制限時間(秒)を決める
function calcLimit(){
  const sec = stage*stage*TIME_CELL + numberKinds()*TIME_KIND + TIME_BASE;
  return Math.round(sec / TIME_UNIT) * TIME_UNIT;
}

// 盤面を決め、正解マスが少なすぎるときは作り直す(特殊マスは割合どおりのランダムで、出ない種類があってもよい)
function prepare() {
  chooseGimmicks();
  do{
    generate();
    judge();
  } while(countSafe() < SAFE_MIN);
  limitSec = calcLimit();
}

// 決まった盤面を画面に並べる
async function create() {
  const target = document.getElementById('waku');
  const kinds = {k: 'kyu', h: 'han', l: 'loop', j: 'jump'};
  const names = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

  const put = (y, x) => {
    const v = num[y][x];
    const isCell = Number.isInteger(v);
    const element = document.createElement(isCell ? 'button' : 'div');
    element.style.height = 100/(stage+2) + '%';
    element.style.width = 100/(stage+2) + '%';
    if(isCell){
      element.style.fontSize = (100/(stage+2))/5 * 2.5 + 'svh';
      element.textContent = v > 0 ? v : '';
      element.classList.add(names[v]);
    }
    else{
      element.classList.add(kinds[v]);
    }
    target.appendChild(element);
    obj[y][x] = element;
  };
  const putBreak = () => {
    const element = document.createElement('div');
    target.appendChild(element);
    element.classList.add('break');
  };

  // 1マスずつ間をあけて並べる。広い盤面では、全体の時間が30面と同じくらいになるようにまとめて並べる
  const began = Date.now();
  const cells = stage*(stage+2);
  const wideTime = STAGE_WIDE*(STAGE_WIDE+2)*25;
  let placed = 0;
  const pace = async () => {
    placed++;
    if(stage <= STAGE_WIDE || placed/cells > (Date.now()-began)/wideTime) await delay(25);
  };

  for(let x=1; x<=stage; x++){
    put(0, x);
    await pace();
  }
  putBreak();
  for(let y=1; y<=stage; y++){
    put(y, 0);
    for(let x=1; x<=stage; x++){
      put(y, x);
      await pace();
    }
    put(y, stage+1);
    putBreak();
  }
  for(let x=1; x<=stage; x++){
    put(stage+1, x);
    await pace();
  }

  label();
}

function remove() {
  let target = document.getElementById('waku');
  target.innerHTML = '';
}

function label() {
  const button = document.querySelectorAll('.zero, .one, .two, .three, .four, .five, .six, .seven, .eight, .nine');
  button.forEach((one) => {
    const set = () => {
      if(clickok && !one.classList.contains('ss')){
        one.classList.add('checked');
        if(stage > STAGE_WIDE) one.style.borderWidth = 0.5*(STAGE_WIDE+2)/(stage+2) + 'svh';
      }
    };
    one.addEventListener('keydown', (event) => {
      event.preventDefault();
    });
    one.addEventListener('click', set);
    one.addEventListener('contextmenu', set);
  })
  clickok = true;
  if(!unlimi){
    const totalTime = (limitSec + carry) * 1000;
    const oldTime = Date.now();
    deadline = oldTime + totalTime;
    document.querySelector('header').innerHTML = limitSec + carry;
    timerId = setInterval(() => {
      const currentTime = Date.now();
      const diff = currentTime - oldTime;

      remainMSec = totalTime - diff + tb*1000;
      remainSec = Math.ceil(remainMSec / 1000);

      // マイナス秒にならないようにガードをかける
      let label = remainSec < 0 ? 0 : remainSec;

      if(remainSec <= 5){
        document.querySelector('header').id = 'limit';
      }

      // タイムアップの判定
      if(remainMSec <= 0){
        clearInterval(timerId);
        label = 0; // 表示を確実に0にする
        clickok = false;
        tyu = 1;
        left = 0;
        // タイマー停止後の最終画面更新をここで行う
        document.querySelector('header').innerHTML = label;
        result();
        return; // 以降の処理（下部の書き換え）を行わずに終了する
      }

      // 通常時の画面更新
      document.querySelector('header').innerHTML = label;
    }, 1000);
  }
}


function judge(){
  for(i=0; i<stage; i++){
    for(j=0; j<stage; j++){
      // 左探索
      explore(i, j, 0, -1);

      // 右探索
      explore(i, j, 0, 1);

      // 下探索
      explore(i, j, -1, 0);

      // 上探索
      explore(i, j, 1, 0);
    }
  }
}

function result(){
  for(i=0; i<stage; i++){
    for(j=0; j<stage; j++){
      if(Number.isInteger(num[i+1][j+1])){
        if(obj[i+1][j+1].classList.contains('checked')){
          if(exp[i+1][j+1] == 1){
            hus++;
            obj[i+1][j+1].classList.add('exploded');
          }
          else if(exp[i+1][j+1] == 0){
            sei++;
            obj[i+1][j+1].classList.add('safe');
          }
        }
        else{
          if(exp[i+1][j+1] == 1){
            obj[i+1][j+1].classList.add('exploded');
          }
          else if(exp[i+1][j+1] == 0){
            mis++;
            obj[i+1][j+1].classList.add('safe');
          }
        }
      }
    }
  }
  // 点数が0以上なら次へ進む。マイナスならその分だけHPが減り、同じステージをもう一度
  kon = sei*POINT_SAFE - mis*POINT_MISS - hus*POINT_WRONG - tb;
  retry = kon < 0;
  const before = total;
  if(retry) total += kon;
  else if(clsub == STAGES) total += FACE_BONUS;
  if(sei >= 1 && mis == 0 && hus == 0){
    total += PERFECT_BONUS;
    let p = document.getElementById('per');
    p.innerText = 'パーフェクト：HP+' + PERFECT_BONUS;
    p.style.color = '#00ff00';
  }
  let s = document.getElementById('scr');
  if(kon >= 0){
    s.innerHTML = '<h3 style="color: red;">正解　　：　+' + POINT_SAFE + ' × ' + sei + '</h3> <h3 style="color: yellow;">未選択　：　-' + POINT_MISS + ' × ' + mis + '</h3> <h3 style="color: royalblue;">不正解　：　-' + POINT_WRONG + ' × ' + hus + '</h3> <h3>今回　　：　' + kon + '</h3>';
  }
  else{
    s.innerHTML = '<h3 style="color: red;">正解　　：　+' + POINT_SAFE + ' × ' + sei + '</h3> <h3 style="color: yellow;">未選択　：　-' + POINT_MISS + ' × ' + mis + '</h3> <h3 style="color: royalblue;">不正解　：　-' + POINT_WRONG + ' × ' + hus + '</h3> <h3>今回　　：　<span>' + kon + '</span></h3>';
  }

  let all = document.getElementById('all');
  total = Math.min(HP_MAX, total);
  const heal = total > before ? '（+' + (total - before) + '）' : ''; // 回復したときだけ、その量を付ける

  all.innerHTML = '<h3>残りHP　：　' + total + heal + '</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';

  if(total <= 0){ 
    over = 1;
    tyu = 1;
    all.innerHTML = '<h3>残りHP　：　' + '<span>' + total + '</span>' + '</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';
    let go = document.getElementById('over');
    go.style.display = 'flex';
    let sub = document.getElementById('submit');
    sub.innerHTML = 'タイトルへ';
  }
  else{    
    let sub = document.getElementById('submit');
    sub.innerHTML = retry ? 'もう一度挑戦' : '次のステージへ';
  }
}

function explore(i, j, di, dj) {
  let cnt = 0;
  let p = 0;
  let stop = 0;
  let no = 0;

  for (let k = 0; k < num[i + 1][j + 1]; k++) {
    no = 1;
    if (p) cnt--;
    else cnt++;

    const ni = i + 1 + di * cnt;
    const nj = j + 1 + dj * cnt;

    switch (num[ni][nj]) {
      case 'k':
        stop = 1;
        break;
      case 'h':
        if (p) {
          p = 0;
        } else {
          p = 1;
        }
        k--;
        break;
      case 'l':
        if (p) cnt += stage+1;
        else cnt -= stage+1;
        k--;
        break;
      case 'j':
        k--;
        break;
    }
    if (stop) break;
  }

  if (!stop && no) {
    exp[i + 1 + di * cnt][j + 1 + dj * cnt] = 1;
  }
}


document.addEventListener('DOMContentLoaded', function() {
    // 1. 指2本以上のピンチ操作を禁止
    document.addEventListener('touchstart', (event) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    }, { passive: false });

    // 2. ダブルタップによるズームを禁止
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (event) => {
      const now = (new Date()).getTime();
      if (now - lastTouchEnd <= 300) {
        event.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });

    checkVersion();
    window.addEventListener('resize', () => {
      const cant = document.getElementById('cant');
      if(window.innerWidth <= 1.4*window.innerHeight){
        cant.style.display = 'flex';
      }
      else{
        cant.style.display = 'none';
      }
    });
    title(); 
});



// 結果が出るまでは、1マスあたりの配点を表示する
function showPoints() {
  const s = document.getElementById('scr');
  s.innerHTML = '<h3 style="color: red;">正解　　：　+' + POINT_SAFE + '</h3> <h3 style="color: yellow;">未選択　：　-' + POINT_MISS + '</h3> <h3 style="color: royalblue;">不正解　：　-' + POINT_WRONG + '</h3> <h3>今回　　：　---</h3>';
  const p = document.getElementById('per');
  p.innerText = 'パーフェクト：HP+' + PERFECT_BONUS;
  p.style.color = 'gray';
}

function setup() {
  if(!ini){
    let all = document.getElementById('all');
    
    if(stage == clmax+1 && !retry){
      clnum++;
    }
    if(clnum){
      if(clsub == STAGES){
        clmax++;
        clsub = 1;
        carry = 0; // 繰り越しは同じ面の中だけ
      }
      else{
        clsub++;
        carry = left;
      }
      clnum = 0;
    }
    
    if(record && (high < (clmax - 3) || (high == (clmax - 3) && high2 < clsub))){
      if(unlimi){
        localStorage.setItem('highScore-s', String(clmax-3));
        localStorage.setItem('highScore-s-sub', String(clsub));
      }
      else{
        localStorage.setItem('highScore', String(clmax-3));
        localStorage.setItem('highScore-sub', String(clsub));
      }
      high = clmax - 3;
      high2 = clsub;
    }
    all.innerHTML = '<h3>残りHP　：　' + total + (total >= HP_MAX ? '（上限）' : '') + '</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';
  }
  ini = 0;

  wmap = [];
  sei = 0, mis = 0, hus = 0, kon = 0;
  tb = 0;
  //zik.innerText = '時間追加　：　0';
  //zik.style.color = 'gray';
  tyu = 0;
  
  stage = clmax+1;
  switch(clmax-4){
    case 0:
      stage = 5;
      break;
    case 1:
      stage = 6;
      break;
    case 2:
      stage = 7;
      break;
    case 3:
      stage = 8;
      break;
    case 4:
      stage = 9;
      break;
    case 5:
      stage = 10;
      break;
    case 6:
      stage = 11;
      break;
    case 7:
      stage = 12;
      break;
    case 8:
      stage = 13;
      break;
    case 9:
      stage = 14;
      break;
    case 10:
      stage = 15;
      break;
    case 11:
      stage = 16;
      break;
    case 12:
      stage = 17;
      break;
    case 13:
      stage = 18;
      break;
  }
  
  for(i=0; i<stage+2; i++){
    obj[i] = [];
    for(j=0; j<stage+2; j++){
      obj[i][j] = '';
    }
  }
  prepare();
  document.querySelector('header').id = 'none';
  if(unlimi) document.querySelector('header').innerHTML = "∞";
  else document.querySelector('header').innerHTML = limitSec + carry;

  let m = document.getElementById('men');
  m.innerHTML = '<h3 style="text-align: center;">' + (clmax-3) + " - " + clsub + '</men>';//ステージ
  showPoints();
  //let tim = document.getElementById('tim');
  //tim.addEventListener('click', plus);
  let sub = document.getElementById('submit');
  sub.innerHTML = '確定';
  sub.addEventListener('click', end);
  remove();
  create();
}

function plus(){
  if(!tyu && clickok){
    tb += 10;
    let zik = document.getElementById('zik');
    zik.innerText = '時間追加　：　' + (-tb);
    zik.style.color = '#ff8800ff';
    remainMSec += 10000;
    remainSec += 10;
    document.querySelector('header').innerHTML = remainSec;
    if(remainSec >= 6){
      document.querySelector('header').id = 'none';
    }
    else if(remainSec <= 5){
      document.querySelector('header').id = 'limit';
    }
    document.querySelector('header')
    let s = document.getElementById('scr');
    s.innerHTML = '<h3 style="color: red;">正解　　：　---</h3> <h3 style="color: yellow;">未選択　：　---</h3> <h3 style="color: royalblue;">不正解　：　---</h3> <h3>今回　　：　' + (-tb) + '</h3>';
  }
}

function end(){
  if(!tyu && clickok){
    clearInterval(timerId);
    clickok = false;
    left = unlimi ? 0 : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    result();
    tyu = 1;
  }
  else if(!over && tyu){
    men++;
    setup();
  }
  else if(over && tyu){
    location.reload();
  }
}

function chc(ele, tag){
  ele.classList.toggle(tag);
}

function gsu(){
  unlimi = 1;
}

// 「12-2」のような入力を面として読む。存在しない面や途中までの入力は null
function readStart() {
  const m = /^(\d+)-([1-3])$/.exec(typed);
  if(!m) return null;
  const face = Number(m[1]);
  return face >= 1 ? [face, Number(m[2])] : null;
}

// タイトル画面でのキー入力から、始める面を決める
function typeStart(event) {
  if(!clickok || document.getElementById('title').classList.contains('fade-out')) return;
  if(event.ctrlKey || event.altKey || event.metaKey) return;
  const key = event.key.normalize('NFKC').replace(/[ー−]/, '-');
  if(key == 'Backspace') typed = typed.slice(0, -1);
  else if(key == 'Escape') typed = '';
  else if(/^[0-9-]$/.test(key)){
    if(/^\d+(-\d?)?$/.test(typed + key)) typed += key;
    else if(key != '-') typed = key; // 続きとして読めない数字は、新しい入力の始まりとみなす
  }
  else return;

  let hint = document.getElementById('hint');
  if(!hint){
    hint = document.createElement('div');
    hint.id = 'hint';
    hint.style.cssText = 'position: absolute; bottom: 8svh; font-size: 2.5svh; color: #A0A0A0;';
    document.getElementById('title').appendChild(hint);
  }
  const start = readStart();
  if(start) hint.textContent = start[0] + '-' + start[1] + 'から開始';
  else if(/-\d$/.test(typed)) hint.textContent = typed + 'はありません';
  else hint.textContent = typed;
}

async function gs(){
  if(clickok){
    clickok = false;
    const start = readStart();
    if(start){
      clmax = start[0] + 3;
      clsub = start[1];
      record = false;
    }
    let highScore;
    let highScore_sub;
    if(unlimi){
      highScore = localStorage.getItem('highScore-s');
      highScore_sub = localStorage.getItem('highScore-s-sub');
    }
    else{
      highScore = localStorage.getItem('highScore');
      highScore_sub = localStorage.getItem('highScore-sub');
    }
    
    if(highScore != null && highScore_sub != null){
      high = parseInt(highScore);
      high2 = parseInt(highScore_sub);
      let all = document.getElementById('all');
      all.innerHTML = '<h3>残りHP　：　' + HP_START + '</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';
    }
    else{
      if(unlimi){
        localStorage.setItem('highScore-s', "1");
        localStorage.setItem('highScore-s-sub', "1");
      }
      else{
        localStorage.setItem('highScore', "1");
        localStorage.setItem('highScore-sub', "1");
      }
      let all = document.getElementById('all');
      all.innerHTML = '<h3>残りHP　：　' + HP_START + '</h3> <h3>最高到達　：　1 - 1</h3>';
    }
    const game = document.getElementById('game');
    const title = document.getElementById('title');
    title.classList.add('fade-out');
    game.style.display = 'block';
    let tim = document.getElementById('tim');
    /*
    if(unlimi){
      tim.style.display = 'none';
    }
    */

    let go = document.getElementById('over');
    go.style.display = 'none';
    await delay(1000);
    setup();
  }
}

function des(){
  if(clickok) window.open("ノイマン・ゼロ操作説明書.pdf", '_blank');
}

function title(){
  const game = document.getElementById('game');
  const title = document.getElementById('title');
  const cant = document.getElementById('cant');
  game.style.display = 'block';
  title.style.display = 'flex';
  showPoints();
  if(window.innerWidth <= 1.4*window.innerHeight)
  {
    cant.style.display = 'flex';
  }
  else{
    cant.style.display = 'none';
  }
  /*テスト
  title.style.display = 'none';
  game.style.display = 'block';
  */

  document.addEventListener('keydown', typeStart);
  const st = document.getElementById('st');
  st.addEventListener('click', gs);
  const de = document.getElementById('de');
  de.addEventListener('click', des);
  const un = document.getElementById('un');
  un.addEventListener('click', gsu);
  un.addEventListener('click', gs);
}







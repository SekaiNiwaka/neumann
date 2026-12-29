const CURRENT_VERSION = "2.0.2";
const elem = document.documentElement;

let wmap = [];
let i, j;
let stage = 5;
let men = 1;
let tyu = 0;
let over = 0;
let sei = 0, mis = 0, hus = 0, kon = 0, total = 50, high = 1, high2 = 1;
let tb = 0;
let timerId;
let clickok = true;
let clmax = 4, clnum = 0, clsub = 1;
let remainMSec, remainSec = 50;
let unlimi = 0;
let ini = 1;

// ===== 難易度の調整値 =====
const HP_MAX = 50;          // HPの上限(開始時のHPと同じ)
const DAMAGE_MAX = 25;      // 1ステージで減るHPの最大値
const SCORE_BASE = 10;      // 正解マスがこの数を超える盤面は、この数の分に換算して増減する
const PERFECT_BONUS = 5;    // パーフェクトのボーナス
const SAFE_MIN = 3;         // 正解マスがこの数より少ない盤面は作り直す
const TIME_START = 1.4;     // 数字1方向あたりの秒数(1-1のとき)
const TIME_DECAY = 0.93;    // 1ステージ進むごとに秒数へ掛ける値(小さいほど早く厳しくなる)
const TIME_MIN = 0.4;       // 数字1方向あたりの秒数の下限
const TIME_GIMMICK = 1.3;   // 反転・ジャンプ・ループが出るステージでの秒数の倍率
const TIME_CELL = 0.2;      // 選択できるマス1つあたりに足す秒数
const GIMMICK_ALWAYS = 4;   // この面からはx-1にも特殊マスを1種類出す
const GIMMICKS = ['h', 'j', 'l']; // 反転・ジャンプ・ループ
let gims = [];              // 現在のステージに出る特殊マスの種類
let learned = [];           // 1-2と2-2で出た種類(2-2は1-2の種類に1つ加える)
let limitSec = 0;           // 現在の盤面の制限時間(秒)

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

function checkVersion() {
  const savedVersion = localStorage.getItem('game_version');
  
  if (savedVersion !== CURRENT_VERSION) {
    // バージョンが異なる、または初回起動の場合
    localStorage.clear(); 
    localStorage.setItem('game_version', CURRENT_VERSION); 
    
    if (savedVersion !== null) {
      location.reload();
      return true; 
    }
  }
  return false;
}

// まだ選ばれていない特殊マスから1種類をランダムに選ぶ
function pickGimmick(used) {
  const rest = GIMMICKS.filter(g => !used.includes(g));
  return rest[Math.floor(Math.random() * rest.length)];
}

// このステージに出す特殊マスの種類を決める
function chooseGimmicks() {
  const face = clmax-3;
  if(clsub <= 1){
    gims = face >= GIMMICK_ALWAYS ? [pickGimmick([])] : [];
  }
  else if(face == 1){
    learned = [pickGimmick([])];
    gims = learned;
  }
  else if(face == 2){
    learned = [...learned, pickGimmick(learned)];
    gims = learned;
  }
  else{
    gims = GIMMICKS;
  }
}

// 選んだ種類がすべて盤面に出ているか
function hasAllGimmicks() {
  return gims.every(g => num.some(row => row.includes(g)));
}

// 盤面の中身(num)を決める
function generate() {
  let random;
  const gimmick = gims.length > 0;
  const han = gims.includes('h'), jump = gims.includes('j'), loop = gims.includes('l');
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
    random = gimmick ? Math.floor(Math.random() * 4) : 2;
    num[0][i+1] = 'k';
    if(gimmick){
      if(random == 0 && han) num[0][i+1] = 'h';
      else if(random == 1 && loop) num[0][i+1] = 'l';
    }
    wmap.push(random);
  }

  for(i=0; i<stage; i++){
    // 左の壁
    random = gimmick ? Math.floor(Math.random() * 4) : 2;
    num[i+1][0] = 'k';
    if(gimmick){
      if(random == 0 && han) num[i+1][0] = 'h';
      else if(random == 1 && loop) num[i+1][0] = 'l';
    }
    wmap.push(random);

    // 内側のマス
    for(j=0; j<stage; j++){
      let special = '';
      if(gimmick && Math.floor(Math.random() * 10) > 7){
        random = Math.floor(Math.random() * 5);
        if(random == 0) special = 'k';
        else if(han && jump) special = random <= 2 ? 'h' : 'j';
        else if(han) special = 'h';
        else if(jump) special = 'j';
        // ループだけのときは普通のマスにする(ループは外枠にしか置けないため)
      }
      if(special){
        num[i+1][j+1] = special;
      }
      else if(Math.floor(Math.random() * 5) >= 3){
        num[i+1][j+1] = 0;
      }
      else{
        random = Math.floor(Math.random() * Math.floor(stage/2));
        num[i+1][j+1] = random <= 8 ? Math.min(9, random + 2) : 0;
      }
    }

    // 右の壁(左がループなら右もループ)
    random = gimmick ? Math.floor(Math.random() * 3) : 2;
    num[i+1][stage+1] = 'k';
    if(gimmick){
      if(wmap[i+stage] == 1 && loop) num[i+1][stage+1] = 'l';
      else if(random == 0 && han) num[i+1][stage+1] = 'h';
    }
  }

  // 下の壁(上がループなら下もループ)
  for(i=0; i<stage; i++){
    random = gimmick ? Math.floor(Math.random() * 3) : 2;
    num[stage+1][i+1] = 'k';
    if(gimmick){
      if(wmap[i] == 1 && loop) num[stage+1][i+1] = 'l';
      else if(random == 0 && han) num[stage+1][i+1] = 'h';
    }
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

// 数字の量とステージの進み具合から制限時間(秒)を決める
function calcLimit() {
  let cells = 0, numbers = 0;
  for(let y=1; y<=stage; y++){
    for(let x=1; x<=stage; x++){
      if(Number.isInteger(num[y][x])){
        cells++;
        if(num[y][x] > 0) numbers++;
      }
    }
  }
  const step = (clmax-4)*2 + (clsub-1); // 1-1を0とした通算ステージ番号
  let perDir = Math.max(TIME_MIN, TIME_START * TIME_DECAY**step);
  if(gims.length > 0) perDir *= TIME_GIMMICK;
  return Math.round(numbers*4*perDir + cells*TIME_CELL);
}

// 盤面を決め、正解マスが少なすぎるときや、選んだ特殊マスが出ていないときは作り直す
function prepare() {
  chooseGimmicks();
  do{
    generate();
    judge();
  } while(countSafe() < SAFE_MIN || !hasAllGimmicks());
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

  for(let x=1; x<=stage; x++){
    put(0, x);
    await delay(25);
  }
  putBreak();
  for(let y=1; y<=stage; y++){
    put(y, 0);
    for(let x=1; x<=stage; x++){
      put(y, x);
      await delay(25);
    }
    put(y, stage+1);
    putBreak();
  }
  for(let x=1; x<=stage; x++){
    put(stage+1, x);
    await delay(25);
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
    const totalTime = limitSec * 1000;
    const oldTime = Date.now();
    document.querySelector('header').innerHTML = limitSec;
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
  // 正解マスが多い盤面でも増減が大きくなりすぎないように換算する
  const raw = sei*1 - mis*3 - hus*5;
  kon = Math.round(raw * SCORE_BASE / Math.max(SCORE_BASE, sei + mis)) - tb;
  if(sei >= 1 && mis == 0 && hus == 0){
    kon += PERFECT_BONUS;
    let p = document.getElementById('per');
    p.innerText = 'パーフェクト　：　+' + PERFECT_BONUS;
    p.style.color = '#00ff00';
  }
  kon = Math.max(-DAMAGE_MAX, kon);
  let s = document.getElementById('scr');
  if(kon >= 0){
    s.innerHTML = '<h3 style="color: red;">正解　　：　+1 × ' + sei + '</h3> <h3 style="color: yellow;">未選択　：　-3 × ' + mis + '</h3> <h3 style="color: royalblue;">不正解　：　-5 × ' + hus + '</h3> <h3>今回　　：　' + kon + '</h3>';
  }
  else{
    s.innerHTML = '<h3 style="color: red;">正解　　：　+1 × ' + sei + '</h3> <h3 style="color: yellow;">未選択　：　-3 × ' + mis + '</h3> <h3 style="color: royalblue;">不正解　：　-5 × ' + hus + '</h3> <h3>今回　　：　<span>' + kon + '</span></h3>';
  }

  // 換算などで上の内訳の合計と変わったときは「合計 → 実際の増減」と表示する
  const plain = raw + (mis == 0 && hus == 0 && sei >= 1 ? PERFECT_BONUS : 0) - tb;
  if(plain != kon){
    s.lastElementChild.innerHTML = '今回　　：　' + plain + ' → ' + (kon >= 0 ? kon : '<span>' + kon + '</span>');
  }

  let all = document.getElementById('all');
  total = Math.min(HP_MAX, total + kon);

  all.innerHTML = '<h3>残りHP　：　' + total + '</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';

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
    sub.innerHTML = '次のステージへ';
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

    if (checkVersion()) return;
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



function setup() {
  if(!ini){
    let all = document.getElementById('all');
    
    if(stage == clmax+1){
      clnum++;
    }
    if(clnum){
      if(clsub == 2){
        clmax++;
        clsub = 1;
      }
      else
        clsub++;
      clnum = 0;
    }
    
    if(high < (clmax - 3) || (high == (clmax - 3) && high2 < clsub)){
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
    all.innerHTML = '<h3>残りHP　：　' + total + '</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';
  }
  ini = 0;

  wmap = [];
  sei = 0, mis = 0, hus = 0, kon = 0;
  tb = 0;
  //zik.innerText = '時間追加　：　0';
  //zik.style.color = 'gray';
  let p = document.getElementById('per');
  p.style.color = 'gray';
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
  else document.querySelector('header').innerHTML = limitSec;

  let m = document.getElementById('men');
  m.innerHTML = '<h3 style="text-align: center;">' + (clmax-3) + " - " + clsub + '</men>';//ステージ
  let s = document.getElementById('scr');
  s.innerHTML = '<h3 style="color: red;">正解　　：　---</h3> <h3 style="color: yellow;">未選択　：　---</h3> <h3 style="color: royalblue;">不正解　：　---</h3> <h3>今回　　：　---</h3>';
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
    result();
    let sub = document.getElementById('submit');
    sub.innerHTML = '次のステージへ';
    tyu = 1;
    if(over){
      sub.innerHTML = 'タイトルへ';
    }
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

async function gs(){
  if(clickok){
    clickok = false;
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
      all.innerHTML = '<h3>残りHP　：　50</h3> <h3>最高到達　：　' + high + " - " + high2 + '</h3>';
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
      all.innerHTML = '<h3>残りHP　：　50</h3> <h3>最高到達　：　1 - 1</h3>';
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

  const st = document.getElementById('st');
  st.addEventListener('click', gs);
  const de = document.getElementById('de');
  de.addEventListener('click', des);
  const un = document.getElementById('un');
  un.addEventListener('click', gsu);
  un.addEventListener('click', gs);
}







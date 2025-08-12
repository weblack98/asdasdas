// Slots using class swapping for each visible slot so symbols appear to 'spin'.
// Configuration
const SYMBOLS = ['symbol-10','symbol-j','symbol-q','symbol-fire','symbol-water','symbol-wind','symbol-lightning','symbol-rock'];
const REEL_COUNT = 6;
const ROWS = 3; // visible rows per reel

// UI
const reels = [];
for(let i=0;i<REEL_COUNT;i++) reels.push(document.getElementById('reel'+i));
const spinBtn = document.getElementById('spin');
const creditsEl = document.getElementById('credits');
const betInput = document.getElementById('bet');
const msg = document.getElementById('message');
const spinSound = document.getElementById('spinSound'), stopSound = document.getElementById('stopSound'), winSound = document.getElementById('winSound'), bgMusic = document.getElementById('bgMusic');

let credits = parseInt(creditsEl.textContent,10);

// helper to set a slot's symbol
function setSlot(reelIndex,rowIndex,symbolClass){
    const slot = reels[reelIndex].children[rowIndex];
    slot.className = 'slot '+symbolClass;
}

// initialize random
function init(){
    for(let r=0;r<REEL_COUNT;r++){
        for(let row=0;row<ROWS;row++){
            setSlot(r,row,SYMBOLS[Math.floor(Math.random()*SYMBOLS.length)]);
        }
    }
}
init();

// Spin logic: for each reel, rapidly change symbols then decelerate
function spin(){
    const bet = Math.max(1,parseInt(betInput.value)||1);
    if(credits < bet){ msg.textContent='No credits'; return;}
    credits -= bet; creditsEl.textContent = credits; msg.textContent='';
    spinBtn.disabled = true;
    spinSound.currentTime=0; spinSound.play();
    bgMusic.play().catch(()=>{});

    const stopDelays = [];
    for(let i=0;i<REEL_COUNT;i++){
        stopDelays.push(1200 + i*500); // base stop time staggered
    }
    // create promises per reel
    const reelPromises = reels.map((reel,ri)=>{
        return new Promise(resolve=>{
            let interval = 80; // initial speed (ms)
            let elapsed = 0;
            const total = stopDelays[ri];
            const tick = ()=>{
                // change each visible slot randomly
                for(let row=0; row<ROWS; row++){
                    setSlot(ri,row, SYMBOLS[Math.floor(Math.random()*SYMBOLS.length)]);
                }
                elapsed += interval;
                // gradually slow: increase interval slightly
                interval = Math.min(220, interval + 6);
                if(elapsed >= total){
                    // final settling: pick final symbols with slight spacing
                    setTimeout(()=>{
                        // choose final symbol for center row
                        const center = SYMBOLS[Math.floor(Math.random()*SYMBOLS.length)];
                        // set center same on adjacent rows occasionally for wins chance
                        setSlot(ri,1,center);
                        // top and bottom random
                        setSlot(ri,0,SYMBOLS[Math.floor(Math.random()*SYMBOLS.length)]);
                        setSlot(ri,2,SYMBOLS[Math.floor(Math.random()*SYMBOLS.length)]);
                        stopSound.currentTime=0; stopSound.play();
                        resolve();
                    }, 120);
                    return;
                }
                // schedule next tick
                setTimeout(tick, interval);
            };
            tick();
        });
    });

    Promise.all(reelPromises).then(()=> {
        // check paylines (3 horizontals + 2 diagonals)
        const grid = [];
        for(let r=0;r<REEL_COUNT;r++){
            const col = [];
            for(let row=0; row<ROWS; row++){
                const cls = reels[r].children[row].classList[1];
                col.push(cls);
            }
            grid.push(col);
        }
        const paylines = [];
        // horizontals
        for(let row=0; row<ROWS; row++){
            paylines.push({name:'Row '+(row+1), pattern: Array.from({length:REEL_COUNT}, (_,i)=>grid[i][row])});
        }
        // diagonal down: rows [0,1,2,0,1,2]
        const diagDown = Array.from({length:REEL_COUNT}, (_,i)=>grid[i][ i % ROWS ]);
        paylines.push({name:'Diag ↓', pattern: diagDown});
        // diagonal up: rows [2,1,0,2,1,0]
        const diagUp = Array.from({length:REEL_COUNT}, (_,i)=>grid[i][ (ROWS-1) - (i % ROWS) ]);
        paylines.push({name:'Diag ↑', pattern: diagUp});

        // evaluate wins: win if all symbols in pattern equal
        let won = false;
        let winLines = [];
        paylines.forEach(pl=>{
            const first = pl.pattern[0];
            if(pl.pattern.every(x=>x===first)){
                won = true;
                winLines.push(pl.name);
            }
        });

        if(won){
            const payout = (bet * 10 * winLines.length);
            credits += payout;
            creditsEl.textContent = credits;
            msg.textContent = '🎉 Ganaste: '+payout+' ('+winLines.join(', ')+')';
            winSound.currentTime=0; winSound.play();
            // highlight winning slots by outlining matching slots
            // find and mark
            for(let r=0;r<REEL_COUNT;r++){
                for(let row=0;row<ROWS;row++){
                    // if a slot belongs to any winning line with same symbol, add class
                    let sym = grid[r][row];
                    // check horizontals
                    winLines.forEach(lineName=>{
                        if(lineName.startsWith('Row')){
                            const idx = parseInt(lineName.split(' ')[1],10)-1;
                            if(row===idx && grid.every((col)=>col[idx]===sym)){
                                reels[r].children[row].classList.add('win');
                            }
                        } else if(lineName==='Diag ↓'){
                            if(grid[r][ r % ROWS ] === sym && diagDown.every(x=>x===sym)){
                                reels[r].children[ r % ROWS ].classList.add('win');
                            }
                        } else if(lineName==='Diag ↑'){
                            const rr = (ROWS-1) - (r % ROWS);
                            if(grid[r][ rr ] === sym && diagUp.every(x=>x===sym)){
                                reels[r].children[ rr ].classList.add('win');
                            }
                        }
                    });
                }
            }
            // remove highlight after timeout
            setTimeout(()=>{
                for(let r=0;r<REEL_COUNT;r++){
                    for(let row=0;row<ROWS;row++){
                        reels[r].children[row].classList.remove('win');
                    }
                }
            },3000);

        } else {
            msg.textContent = 'No hubo premio';
        }

        spinBtn.disabled = false;
    });
}

// wire
spinBtn.addEventListener('click', spin);

import { rtdb, getDatabase, ref, set, onValue, onChildAdded, onChildChanged, onChildRemoved } from "/myFirebase.js";

let landscapeMode;
let screenHeight;
let screenWidth;
let rootFontSize;
let participationNum;
onValue(ref(rtdb, "workshop/participation/number"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;
  participationNum = data;
});
const emojiRegex = /\p{Emoji}/gu; // 'g' for global, 'u' for Unicode mode
let sectionShowed = null;
let allSteps = [];
let stepCurrentIndex = 0;
let stepCurrent = null;
let currentQuestionID = "";
let cellsIds = [];
let cIndex = -1;
let answerFS;
let kasesIds = [];
let xIndex = -1;
const positions = ["top", "top left", "top right", "bottom", "bottom left", "bottom right", "left", "right", "center", "center", "center", "center"];
let shuffledPositions = [];
const tilts = ["tilt15", "tilt-15", "notilt", "tilt75", "tilt-75"];
let shuffledTilts = [];
const colors = ["softBlue", "teal", "purple"];
let shuffledColors = [];

updateViewportVars();
function updateViewportVars() {
  // const winnerHeight = window.innerHeight;
  // const winnerWidth = window.innerWidth;
  screenHeight = window.innerHeight - 16;
  screenWidth = window.innerWidth - 16;
  if(screenWidth > screenHeight){ //if true => landscape mode (16:9)
    landscapeMode = true;
    let newWidth = screenHeight * 16 / 9;
    screenWidth = newWidth > screenWidth ? screenWidth : newWidth;
  } else if(screenHeight > screenWidth){ // portrait mode (20:9)
    landscapeMode = false;
    let newHeight = screenWidth * 20 / 9;
    screenHeight = newHeight > screenHeight ? screenHeight : newHeight;
  };
  rootFontSize = screenHeight / 23.5; // not sure that's the way... why not a règle de trois? ... 23.5 donne 36px sur un écran 848px
    document.documentElement.style.setProperty('--vh', `${screenHeight}px`);
    document.documentElement.style.setProperty('--vw', `${screenWidth}px`);
    document.documentElement.style.setProperty('--fs', `${rootFontSize}px`);
  //document.querySelector("#newDim").innerHTML = `vh: ${screenHeight}px<br>vw: ${screenWidth}px<br>fs: ${rootFontSize}px`;
};

window.addEventListener('resize', updateViewportVars);
window.addEventListener('orientationchange', updateViewportVars);

function handleCommand(action, data){
  switch(action){
    case "thisSlide":
      thisSlide(data);
      break;
    case "slideNext":
      slideNext();
      break;
    case "slidePrev":
      slidePrev();
      break;
    case "stepNext":
      stepNext();
      break;
    case "stepPrev":
      stepPrev();
      break
    case "addingSlide":
      addingSlide();
      break
    case "rain":
      wordCheck(data); //check if 1 word or an array... then call wordRain once or multiple times
      break;
    case "unveilIt":
      unveilIt(data);
      break;
    case "addWisdom":
      addWisdom(data);
      break;
    case "makeThisAppear":
      makeThisAppear(data);
      break;
    case "addingStuff":
      addingStuff(data);
      break;
    case "clickClass":
      clickClass(data);
      break;
    case "fs":
      fullscreen();
      break;
    case "efs":
      exitFullscreen();
      break;
    case "refresh":
      refreshControl();
      break;
    default:
      console.log(action, data);
      break;
  };
};

function thisSlide(slideNum){
  let sectionToShow = document.querySelector(`section[data-slide="${slideNum}"]`);
  displaySection(sectionToShow);
};

function orderSlides() {
  let slideNum = 0;
  document.querySelectorAll('section[data-slide]').forEach(section => {
    section.dataset.slide = slideNum;
    slideNum++;
  });
};

function idSteps(){
  document.querySelectorAll('[data-step], [onclick], template.question').forEach(step  => {
    if (!step.dataset.uuid?.trim()) {
      step.dataset.uuid = crypto.randomUUID();
    };
    if (step instanceof HTMLTemplateElement) {
      let form = step.content.querySelector('form.answeringForm');
      if (!form.dataset.uuid?.trim()) {
        form.dataset.uuid = crypto.randomUUID();
      };
    };
  });
};

function getAllSlides(){
  orderSlides();
  idSteps();
  let allSlides = [];
  document.querySelectorAll("section").forEach(section => {
    let slide = {
      num: section.dataset.slide,
      titre: section.dataset.titre,
      type: section.dataset.type
    };
    allSlides.push(slide);
  });
  return allSlides;
};
function sendAllSlides(newInfo){
  set(ref(rtdb, "workshop/feedback"), {
    need: "all",
    info: newInfo,
    timestamp: Date.now()
  });
};

function displaySection(sectionToShow){
  allSteps = [];
  stepCurrentIndex = -1;
  stepCurrent = null;
  cellsIds = [];
  cIndex = -1;
  answerFS = rootFontSize;
  kasesIds = [];
  xIndex = -1;
  shuffledPositions = [];
  shuffledTilts = [];
  shuffledColors = [];
  document.querySelectorAll("section").forEach(section => {
    if(section == sectionToShow){
      section.classList.remove("displayNone");
    } else{
      section.classList.add("displayNone");
    };
  });
  sectionShowed = sectionToShow;

  if(sectionShowed.classList.contains("imaging")){
    fixImaging();
  };

  let currentSlideNotes = "";
  if(sectionShowed.classList.contains("noted")){
    currentSlideNotes = getCurrentSlideNotes();
  };
  
  set(ref(rtdb, "workshop/participation/question"), null);
  let question = "";
  currentQuestionID = "";
  if(sectionShowed.classList.contains("questioning")){
    getQuestionID();
    question = getQuestion();
    createAnswerGrid();
    activateAnswersListeners();
  };

  //freeStyle
  let free = false;
  if(sectionShowed.classList.contains("addingStuff")){
    free = true;
  };

  //words
  let words = false;
  if(sectionShowed.classList.contains("wordCloud")){
    wordCloudCreation();
    words = true;
  };

  //toUnveil
  let phrases = false;
  if(sectionShowed.classList.contains("toBeUnveilled")){
    phrases = true;
  };

  if(sectionShowed.classList.contains("stepped")){
    stepsCreation();
  };
  //stepsButton (whether sectionShowed is stepped or not)
  let stepButtonStates = getStepButtonState(); 

  //currentSlide
  let currentSlideInfo = getCurrentSlideInfo();

  let currentSlideHTML = getCurrentSlideHTML();

  let wholeDisplay = {
    free: free,
    words: words,
    phrases: phrases,
    question: question,
    steps: stepButtonStates,
    current: currentSlideInfo,
    html: currentSlideHTML,
    notes: currentSlideNotes
  };
  set(ref(rtdb, "workshop/feedback"), {
    need: "display",
    info: wholeDisplay,
    timestamp: Date.now()
  });
};

function getCurrentSlideInfo(){
  let currentSlideInfo = {
    num: sectionShowed.dataset.slide,
    titre: sectionShowed.dataset.titre,
    type: sectionShowed.dataset.type
  };
  return currentSlideInfo;
};

function getCurrentSlideHTML(){
  const original = sectionShowed;
  const clone = original.cloneNode(true);

  if(sectionShowed.classList.contains("wordCloud")){
    const words = getWords();

    let wordDropdownOptions = words.map(group => {
      let title = group[0];
      let allOfThem = [];
      let options = group.map((word, idx) => {
        if(idx !== 0){
          let match = word.match(emojiRegex);
          let wordValue = match ? match[0] : word.replaceAll(`"`, `'`);
          allOfThem.push(wordValue);
          return `<option value="${wordValue}">${word}</option>`;
        };
      }).join("");
      const allOfThemEncoded = encodeURIComponent(JSON.stringify(allOfThem));
      return `<optgroup label="${title}">
        <option value="${allOfThemEncoded}">*** ${title}</option>
        ${options}
      </optgroup>`;
    }).join("");

    clone.querySelector("div.toStorm").innerHTML = `<select class="selectTheirChoice" id="wordDropdown">
      <option value="">--Options--</option>
      ${wordDropdownOptions}
    </select>
    <input class="addTheirChoice" id="wordInput" type="text"></input>`;

    removeStuff(clone, "span.toStorm");
    removeStuff(clone, "div.cloudBoardTotal");
  };

  if(sectionShowed.classList.contains("toBeUnveilled")){
    const phrases = getPhrases();

    let phrasesDropdownOptions = phrases.map((sentence) => {
      return `<option value="${sentence.code}">${sentence.phrase}</option>`;
    }).join("");

    clone.querySelector("div.toBeUnveilled").innerHTML = `<select class="selectTheirChoice" id="phraseDropdown"">
      <option value="">--Options--</option>
      ${phrasesDropdownOptions}
    </select>
    <input class="addTheirChoice" id="phraseInput" type="text"></input>`;

    removeStuff(clone, "ul.unveillingList");
  };

  if(sectionShowed.classList.contains("imaging")){
    let image = clone.querySelector("img");
    image.style.width = "20%";
    image.style.height = "auto";
  };
  
  // if(sectionShowed.classList.contains("stepped")){
  //   // let x = 1;
  //   clone.querySelectorAll("[data-step]").forEach(el => { //il faut enlever ceux qui sont 0 (que tu veux pas qui soient comptés)
  //     // if (el.dataset.step == "") {
  //     //   el.dataset.step = x;
  //     // };
  //     // x++
  //     // if(el.dataset.group){

  //     // }

  //     el.dataset.uuid = crypto.randomUUID();
  //     el.setAttribute(
  //       "onclick",
  //       "makeThisAppear(this)"
  //     );
  //   });
  // };

  if(sectionShowed.classList.contains("noted") || clone.querySelector("template.notes")){
    clone.querySelector("template.notes").remove();
  };
  if(sectionShowed.classList.contains("questioning") || clone.querySelector("template.question")){
    clone.querySelector("template.question").remove();
  };

  return clone.outerHTML;
};

function getCurrentSlideNotes(){
  const template = sectionShowed.querySelector("template.notes");
  const clone = template.cloneNode(true);
  return clone.innerHTML;
};

function getQuestionID(){
  const template = sectionShowed.querySelector("template.question");
  const clone = template.cloneNode(true);
  currentQuestionID = clone.content.querySelector("form.answeringForm").dataset.uuid;
};
function activateAnswersListeners(){

  onChildAdded(ref(rtdb, `workshop/participation/answer/${currentQuestionID}`), (snap) => {
    const answer = { user: snap.key, ...snap.val() };
    // if (answer.timestamp < questionSentAt) {
    //   // old answers → start fresh
    //   set(ref(rtdb, "workshop/participation/answer"), null); //???
    //   return;
    // };
    console.log(answer);
    // check if there is already an element with the data-userID="${answer.user}"
    const el = sectionShowed.querySelector(`[data-user="${answer.userID}"]`);
    if(el){ // if so, then make sure the innerText === answer.answer
      el.innerText = answer.answer;
      el.style.fontSize = `${answer.answer.match(emojiRegex) ? answerFS : 1}rem`;
    } else{ // if not, add it
      addAnswer(answer.userID, answer.answer);
    };
  });

  onChildChanged(ref(rtdb, `workshop/participation/answer/${currentQuestionID}`), (snap) => {
    const answer = { user: snap.key, ...snap.val() };
    console.log(answer);
    // check if there is already an element with the data-userID="${answer.user}"
    const el = sectionShowed.querySelector(`[data-user="${answer.userID}"]`);
    if(el){ // if so, then update the innerText with answer.answer
      el.innerText = answer.answer;
      el.style.fontSize = `${answer.answer.match(emojiRegex) ? answerFS : 1}rem`;
    } else{ // if not, add it
      addAnswer(answer.userID, answer.answer);
    };
  });

  onChildRemoved(ref(rtdb, `workshop/participation/answer/${currentQuestionID}`), (snap) => {
    const answer = { user: snap.key, ...snap.val() };
    console.log(answer);
    // make sure there is already an element with the data-userID="${answer.userID}"
    const el = sectionShowed.querySelector(`[data-user="${answer.userID}"]`);
    if(el){// if so, then remove it
      el.remove();
    };
  });
};

function getQuestion(){
  const template = sectionShowed.querySelector("template.question");
  const clone = template.cloneNode(true);
  return clone.innerHTML;
};

function createAnswerGrid() {
  cellsIds = [];
  cIndex = -1;
  answerFS = rootFontSize;
  let sqrt = Math.sqrt(participationNum);
  let rowNum;
  let colNum;
  if (Number.isInteger(sqrt)) {
    // No decimals
    rowNum = colNum = sqrt;
  } else {
    // Has decimals
    rowNum = Math.floor(sqrt);
    colNum = Math.ceil(sqrt);
  };
  let cellNum = rowNum * colNum;
  let cellAll = [];
  for (let r = 1; r < (rowNum + 1); r++) {
    for(let c = 1; c < (colNum + 1); c++){
      cellAll.push(`<div id="cellR${r}C${c}" style="grid-row: ${r}; grid-column: ${c};"></div>`);
      cellsIds.push(`cellR${r}C${c}`);
    };
  };
  cellsIds = shuffleArray(cellsIds);
  let cellAllJoined = cellAll.join("");
  let gridContainer = `<div id="answersContainer" style="display: grid; grid-template-rows: repeat(${rowNum}, 1fr); grid-template-columns: repeat(${colNum}, 1fr); width: 100%; height: 100%;">${cellAllJoined}</div>`;
  let oldgrid = sectionShowed.querySelector("#answersContainer");
  if(oldgrid){
    oldgrid.remove();
  };
  sectionShowed.insertAdjacentHTML("beforeend", gridContainer);
  const cellTest = sectionShowed.querySelector("#cellR1C1");
  const cellTestHeight = Number(window.getComputedStyle(cellTest).getPropertyValue("height").slice(0, -2));
  const fullAnswerFS = cellTestHeight * 3 / 4;
  answerFS = fullAnswerFS / rootFontSize;
};

function addAnswer(userID, answer){
  cIndex++;
  const cell = sectionShowed.querySelector(`#${cellsIds[cIndex]}`);
  if(!cell) return
  cell.innerHTML = `<p data-user="${userID}" class="answer shown" style="font-size: ${answer.match(emojiRegex) ? answerFS : 1}rem">${answer}</p>`;
};

// function makeThisAppear(data){
//   const el = document.querySelector(`[data-uuid="${data}"]`);
//   el?.classList.remove("invisible");
// };

function removeStuff(endroit, element){
  let allTheStuff = endroit.querySelectorAll(element);
  allTheStuff.forEach(stuff => {
    stuff.remove();
  });
};

function slideNext(){
  let sectionToShow;
  let sectionShowedValue = sectionShowed.dataset.slide;
  let sectionShowedNum;
  if(sectionShowedValue.includes("-")){
    sectionShowedNum = Number(sectionShowedValue.replace("-", "."));
  } else{
    sectionShowedNum = Number(sectionShowedValue);
  };
  console.log(sectionShowedNum);
  if(sectionToShow = document.querySelector(`section[data-slide="${String(sectionShowedNum + .1).replace(".", "-")}"]`)){
    sectionToShow = document.querySelector(`section[data-slide="${String(sectionShowedNum + .1).replace(".", "-")}"]`);
    console.log(sectionToShow);
  } else{
    sectionToShow = document.querySelector(`section[data-slide="${Math.trunc(sectionShowedNum) + 1}"]`);
    console.log(sectionToShow);
  };
  //console.log(sectionToShow.dataset.slide);
  if(sectionToShow){
    displaySection(sectionToShow);
  };
};
window.slideNext = slideNext;

function slidePrev(){
  let sectionToShow;
  let sectionShowedValue = sectionShowed.dataset.slide;
  let sectionShowedNum;
  if(sectionShowedValue.includes("-")){
    sectionShowedNum = Number(sectionShowedValue.replace("-", "."));
  } else{
    sectionShowedNum = Number(sectionShowedValue);
  };
  console.log(sectionShowedNum);
  if(sectionToShow = document.querySelector(`section[data-slide="${String(sectionShowedNum - .1).replace(".", "-")}"]`)){
    sectionToShow = document.querySelector(`section[data-slide="${String(sectionShowedNum - .1).replace(".", "-")}"]`);
  } else{
    sectionToShow = document.querySelector(`section[data-slide="${Math.trunc(sectionShowedNum) - 1}"]`);
  };
  console.log(sectionToShow.dataset.slide);
  if(sectionToShow){
    displaySection(sectionToShow);
  };
};
window.slidePrev = slidePrev;

function fixImaging(){
  let image = sectionShowed.querySelector("img");
  image.classList.add(landscapeMode ? "landscapeMode" : "portraitMode");
};

function stepsCreation(){
  let unorderedAllSteps = [];
  sectionShowed.querySelectorAll('[data-step]').forEach(step => {
    /* Pour chaque [data-step], on cré un objet avec 
        element (ici, step)
        shown (step.classList.contains("invisible") ? false : true) // if true, means it's showing, we see it
    */
    if(!step.classList.contains("invisible")){
      step.classList.add("shown"); // Comme ça, il va être jaune dans WorkshopControl
    };
    unorderedAllSteps.push(step);
  });
  //put them in order!
  if(sectionShowed.classList.contains("numberedStepped")){
    // allSteps = unorderedAllSteps.sort((a, b) => {    //allSteps = Array.from(unorderedAllSteps).sort((a, b) => {
    //   return Number(a.dataset.step) - Number(b.dataset.step);
    // });
    const grouped = {};
    unorderedAllSteps.forEach(el => {
      const step = Number(el.dataset.step);
      grouped[step] ??= [];
      grouped[step].push(el);
    });
    allSteps = Object.keys(grouped)
    .map(Number) // convert keys to numbers
    .sort((a, b) => a - b)
    .map(step => ({
      step: step, //we don't actually use/need that
      elements: grouped[step]
    }));
  } else{
    let x = 1;
    unorderedAllSteps.forEach(el => {
      el.dataset.step = x;
      const newStep = {
        step: x, //we don't actually use/need that
        elements: [el]
      };
      allSteps.push(newStep);
      x++
    });
    //allSteps = unorderedAllSteps;   //allSteps = Array.from(unorderedAllSteps);
  };
  //stepCurrentIndex = -1; // This will have to be found instead. Find the index of the last step that is shown.

  stepCurrentIndex = allSteps.findLastIndex(step => isStepShown(step));
  //stepCurrent = allSteps[stepCurrentIndex];
};

function isStepShown(step){
  return step.elements[0].classList.contains("invisible") ? false : true;
};

function stepNext(){
  let shownStepUUID = [];
  if(stepCurrentIndex <= allSteps.length - 2){
    stepCurrentIndex = stepCurrentIndex + 1;
    stepCurrent = allSteps[stepCurrentIndex];
    stepCurrent.elements.forEach(element => {
      element.classList.remove("invisible");
      element.classList.add("shown");
      shownStepUUID.push(element.dataset.uuid);
    });
    ;
    //get the uuid and it to control so that it'll light it up
  };
  let stepButtonStates = getStepButtonState();
  const info = {
    sBS: stepButtonStates,
    sSU: shownStepUUID
  };
  sendNewStep(info);
};

function stepPrev(){
  let hiddenStepUUID = [];
  if(stepCurrentIndex > -1){
    stepCurrent = allSteps[stepCurrentIndex];
    stepCurrent.elements.forEach(element => {
      element.classList.add("invisible");
      element.classList.remove("shown");
      hiddenStepUUID.push(element.dataset.uuid);
    });
    stepCurrentIndex = stepCurrentIndex - 1;
    stepCurrent = allSteps[stepCurrentIndex];
  };
  let stepButtonStates = getStepButtonState();
  const info = {
    sBS: stepButtonStates,
    hSU: hiddenStepUUID
  };
  sendOldStep(info);
};

function getStepButtonState(){
  let nextState = allSteps == [] ? false : stepCurrentIndex <= allSteps.length - 2 ? true : false;
  let prevState = allSteps == [] ? false : stepCurrentIndex !== -1 ? true : false;
  let stepButtonStates = {
    next: nextState,
    prev: prevState
  };
  return stepButtonStates;
};

function sendNewStep(info){
  set(ref(rtdb, "workshop/feedback"), {
    need: "newStep",
    info: info,
    timestamp: Date.now()
  });
};
function sendOldStep(info){
  set(ref(rtdb, "workshop/feedback"), {
    need: "oldStep",
    info: info,
    timestamp: Date.now()
  });
};

function addingSlide(){
  let slideNum = (Number(sectionShowed.dataset.slide.replace("-", ".")) + 0.1).toString().replace(".", "-");
  sectionShowed.insertAdjacentHTML("afterend", `<section data-slide="${slideNum}" data-titre="FreeStyle" data-type="☢️" class="middleStuff centerStuff stepped noted addingStuff" style="text-align: center;">
    <template class="notes">
      <form id="addingForm" action="submit" style="display: flex; flex-flow: column nowrap; align-items: stretch; gap: 1dvh; padding: 1dvh 5dvw;">
        <textarea name="addingText" style="display: block;"></textarea>
        <label style="display: inline-flex;">
          <input type="radio" name="addingStyle" value="h1"/>
          <p style="font-family: 'Imprima', sans-serif; color: #d43c3b; font-weight: 600;">H1</p>
        </label>
        <label style="display: inline-flex;">
          <input type="radio" name="addingStyle" value="h2"/>
          <p style="font-family: 'Quicksand', sans-serif; font-style: italic; color: #ff8704; font-weight: 500;">H2</p>
        </label>
        <label style="display: inline-flex;">
          <input type="radio" name="addingStyle" value="p"/>
          <p style="font-family: 'Quicksand', sans-serif; color: #e5e5e5; font-weight: 500;">p</p>
        </label>
        <button type="submit">Go Go Go!</button>
        <button type="reset">Nope!</button>
      </form>
    </template>
  </section>`);
  //now we need to have it added in wc in the allpages
  let newAllSlides = [];
  document.querySelectorAll("section").forEach(section => {
    let slide = {
      num: section.dataset.slide,
      titre: section.dataset.titre,
      type: section.dataset.type
    };
    newAllSlides.push(slide);
  });
  let currentSlide = getCurrentSlideInfo(); //object
  const newInfo = {
    slides: newAllSlides,
    current: currentSlide
  }
  sendAllSlides(newInfo);
};

function addingStuff(data){
  sectionShowed.insertAdjacentHTML("beforeend", `<${data.style} data-step="${data.step}" data-uuid="${data.uuid}" class="shown">${data.text}</${data.style}>`);
  let el = sectionShowed.querySelector(`[data-uuid="${data.uuid}"]`)
  const newStep = {
    step: data.step, //we don't actually use/need that
    elements: [el]
  };
  allSteps.push(newStep);
  stepCurrentIndex = allSteps.findLastIndex(step => isStepShown(step));
  stepCurrent = allSteps[stepCurrentIndex];
  let shownStepUUID = [];
  shownStepUUID.push(data.uuid);
  let stepButtonStates = getStepButtonState();
  const info = {
    sBS: stepButtonStates,
    sSU: shownStepUUID
  };
  sendNewStep(info);
};

function clickClass(data){
  const el = sectionShowed.querySelector(`[data-uuid="${data.uuid}"]`);
  if(!el) return
  if(el.classList.contains(data.class)){
    el.classList.remove(data.class);
  } else{
    el.classList.add(data.class);
  };
};




function wordCloudCreation(){
  const screenWidthLimit = 900;
  const numberColumnMax = 4;
  const numberColumnMin = 3;
  const numberLineMax = 4;
  const numberLineMin = 3;
  const wordCloudMargin = 150;

  kasesIds = [];
  xIndex = -1;
  shuffledPositions = [];
  shuffledTilts = [];
  shuffledColors = [];

  let newWidth = landscapeMode ? screenWidth - wordCloudMargin : screenWidth;
  let colNum = screenWidth > screenWidthLimit ? numberColumnMax : numberColumnMin;
  let linNum = screenHeight > screenWidthLimit ? numberLineMax : numberLineMin;

  document.documentElement.style.setProperty('--wCBT', `${newWidth}px`);
  let kaseWidth = (newWidth) / colNum;
  

  let topHeight = Number(getComputedStyle(sectionShowed.querySelector(".topText")).height.match(/\d+/g)[0]);
  let bottomHeight = Number(getComputedStyle(sectionShowed.querySelector(".bottomText")).height.match(/\d+/g)[0]);
  
  let kaseHeight = (screenHeight - (topHeight + bottomHeight)) / linNum;

  let kaseNum = 0;
  let lins = [];
  for(let lin = 0; lin < linNum; lin++){
    let cols = [];
    for(let col = 0; col < colNum; col++){
      let kaseId = "cBC" + (kaseNum + 1);
      let kase = `<div class="cloudBoardCase" id="${kaseId}" style="width:${kaseWidth}px; height:${kaseHeight}px;"></div>`;
      cols.push(kase);
      kasesIds.push(kaseId);
      kaseNum++;
    };
    let thisLineCols = cols.join("");
    let line = `<div class="cloudBoardLine">${thisLineCols}</div>`;
    lins.push(line);
  };
  let allTheLines = lins.join("");
  sectionShowed.querySelector("#cloudBoardTotal").innerHTML = allTheLines;

  //Creating the randomized arrays
  kasesIds = shuffleArray(kasesIds);
  shuffledPositions = multiShuffle(positions);
  shuffledTilts = multiShuffle(tilts);
  shuffledColors = multiShuffle(colors);
};

function getWords(){
  // return Array.from(sectionShowed.querySelectorAll("span.toRain")).map(element => element.innerText);
  let words = [];
  sectionShowed.querySelectorAll("span.toStorm").forEach(storm => {
    let rain = [];
    storm.querySelectorAll("span").forEach(drop => {
      rain.push(drop.innerHTML);
    })
    words.push(rain);
  });
  return words;
};

function getPhrases(){
  let phrases = [];
  sectionShowed.querySelectorAll('input[name="unveilable"]').forEach(sentence => {
    let phrase = sectionShowed.querySelector(`label[for="${sentence.id}"] > span.phraseToUnveil`).innerText;
    let code = sentence.value;
    let toUnveil = {
      phrase: phrase,
      code: code
    };
    phrases.push(toUnveil);
  });
  console.log(phrases);
  
  return phrases;
};

//To randomize
function shuffleArray(arr) {
  const newArr = [...arr];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
}

function multiShuffle(arr) {
  let times = Math.ceil(kasesIds.length / arr.length);
  const result = [];
  for (let i = 0; i < times; i++) {
    const shuffled = shuffleArray(arr);
    result.push(...shuffled);
  }
  return result;
};

function wordCheck(word) {

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  async function displayWords(words) {
    for (const part of words) {
      wordRain(part);
      await sleep(1000);
    };
  };

  try {
    const decoded = decodeURIComponent(word);
    const json = JSON.parse(decoded);

    if (Array.isArray(json)) {
      displayWords(json);
      return;
    };
  } catch {
    // not JSON → fall through
  };

  // Default case: single word
  wordRain(word);
};




function wordRain(word){ 
  console.log(word);
  //check if 1 word or an array...
  xIndex++; 
  let emoji = word.match(emojiRegex) ? true : false;
  let thisKase = sectionShowed.querySelector("#" + kasesIds[xIndex]);
  thisKase.innerHTML = `<span class="wordSpan ${emoji ? "emojiSpan" : ""} ${shuffledPositions[xIndex]} ${shuffledTilts[xIndex]}">${word}</span>`;
  //  style="background-color:var(--accent-30-${shuffledColors[xIndex]})"

  // let thisSpan = thisKase.querySelector("span");
  // if(!emoji){
  //   letsFitIt(thisSpan);
  // };
  
};
//toUnveil?? class="typcn typcn-media-stop-outline {font-size: 2.05em; line-height: .9em;} => class="typcn typcn-input-checked {font-size: 1.8em;}
function unveilIt(toUnveil){
  sectionShowed.querySelector(`input[name="unveilable"][value="${toUnveil}"]`).checked = true;
};

function addWisdom(phrase) {
  sectionShowed.querySelector("ul").insertAdjacentHTML('beforeend', `<li>
    <p class="toUnveil">
      <span class="emojiOfWisdom">🤩</span>
      <span class="unveilled">${phrase}</span>
    </p>
  </li>`
  );
};

async function letsFitIt(element) {
  const prevOverflowWrap = element.style.overflowWrap;
  const prevWordBreak = element.style.wordBreak;
  let nowHeight = element.scrollHeight;
  let nowLineHeight = parseFloat(getComputedStyle(element).lineHeight);
  let nowNumberOfLines = Math.floor(nowHeight / nowLineHeight);
  console.log('nowNumberOfLines: ' + nowNumberOfLines);
  let nowFontSize = parseFloat(getComputedStyle(element).fontSize);
  console.log("nowFontSize first: " + nowFontSize)
  element.style.overflowWrap = "break-word";

  while (true) {
    nowFontSize++;
    element.style.fontSize = nowFontSize + "px";

    // 🔥 allow DOM to update
    await new Promise(resolve => requestAnimationFrame(resolve));

    let newHeight = element.scrollHeight;
    let newLineHeight = parseFloat(getComputedStyle(element).lineHeight);
    let newNumberOfLines = Math.floor(newHeight / newLineHeight);

    if (newNumberOfLines > nowNumberOfLines) {
      // We exceeded the limit — stop
      break;
    }
  }
 console.log("nowFontSize out: " + nowFontSize)

  // Go back to the last valid size
  element.style.fontSize = (nowFontSize - 1) + "px";
  element.style.overflowWrap = prevOverflowWrap;
  element.style.wordBreak = prevWordBreak;
};

function refreshControl(){
  let words = false;
  if(sectionShowed.classList.contains("wordCloud")){
    wordCloudCreation();
    words = true;
  };

  //toUnveil
  let phrases = false;
  if(sectionShowed.classList.contains("toBeUnveilled")){
    phrases = true;
  };

  if(sectionShowed.classList.contains("imaging")){
    fixImaging();
  };

  //freeStyle
  let free = false;
  if(sectionShowed.classList.contains("addingStuff")){
    free = true;
  };

  set(ref(rtdb, "workshop/participation/question"), null);
  let question = "";
  currentQuestionID = "";
  if(sectionShowed.classList.contains("questioning")){
    getQuestionID();
    question = getQuestion();
    createAnswerGrid();
    activateAnswersListeners();
  };

  if(sectionShowed.classList.contains("stepped")){
    stepsCreation();
  };

  let stepButtonStates = getStepButtonState(); //object

  let allSlides = getAllSlides(); //array of objects

  let currentSlide = getCurrentSlideInfo(); //object

  let currentSlideHTML = getCurrentSlideHTML();

  let currentSlideNotes = "";
  if(sectionShowed.classList.contains("noted")){
    currentSlideNotes = getCurrentSlideNotes();
  };

  let refreshAll = {
    free: free,
    words: words,
    phrases: phrases,
    question: question,
    steps: stepButtonStates,
    slides: allSlides,
    current: currentSlide,
    html: currentSlideHTML,
    notes: currentSlideNotes
  };

  set(ref(rtdb, "workshop/feedback"), {
    need: "refresh",
    info: refreshAll,
    timestamp: Date.now()
  });
  
};

document.querySelector("#fullScreenCB").addEventListener("change", ev => {
  if(ev.target.checked){
    fullscreen()
  } else{
    exitFullscreen()
  };
});

function fullscreen(){
  console.log("fullscreen");
  const elem = document.documentElement; // The entire page         
  // Activate fullscreen
  if (elem.requestFullscreen) {
      elem.requestFullscreen();
  } else if (elem.webkitRequestFullscreen) { // Chrome, Safari, and Opera
      elem.webkitRequestFullscreen();
  } else if (elem.msRequestFullscreen) { // IE/Edge
      elem.msRequestFullscreen();
  };
  updateViewportVars();
};

function exitFullscreen(){
  if (document.fullscreenElement) {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) { // Chrome, Safari, and Opera
      document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) { // IE/Edge
      document.msExitFullscreen();
    };
  };
  updateViewportVars();
};

orderSlides();
idSteps();
let sectionToShow = document.querySelector('section[data-slide="0"]');
displaySection(sectionToShow);





document.body.style.visibility = "visible";

const pageLoadedAt = Date.now();

onValue(ref(rtdb, "workshop/control"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  if (data.timestamp < pageLoadedAt && data.action !== "refresh") {
    // old command → start fresh
    set(ref(rtdb, "workshop/control"), null);
    set(ref(rtdb, "workshop/feedback"), null);
    return;
  }; //else do "refresh" or wait for the next command

  handleCommand(data.action, data.data);

  set(ref(rtdb, "workshop/control"), null);
});


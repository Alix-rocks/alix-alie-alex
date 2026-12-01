/*
Un bouton dans wc:
w mesure h et w de l'écran réel
on sait déjà les h et w de notre écran et c'est nos dimensions de base. On veut garder le même ratio.
Si h est plus grand que w (portrait) on utilise 100% de w et limite h.
Si w est plus grand que h (landscape) on utilise 100% de h et limite w.
le body reste 100% partout (pour que le background soit uniforme), mais le container est limité pour garder le même ratio.
on calcule aussi le pourcentage de différence entre la taille de l'écran et notre écran; règle de trois
1/mon h = ?/new h
? = ratio pour transformer toutes les valeurs qui sont en pixels (à mettre à jour dans le root du w.css (--ratio))
-> dans w.html et w.css tout ce qui peut être en %, tant mieux, mais tout ce qui est en pixels, on va les changer pour:
calc(..px * var(--ratio))

....
C'est la même chose que d'utiliser des rem pour tout et juste changer le body font-size px ... (ce que j'avais déjà à moitié fait dans w.js...)
*/


import { rtdb, getDatabase, ref, get, set, remove, onValue, onChildAdded, onChildChanged, onChildRemoved } from "/myFirebase.js";

let allSlides = [];
let freeStep = 0;
let currentQuestionID = "";
//let allMiniSlides = null;

let participationNum = 0;
const participationNumInput = document.querySelector("#participationNum");
get(ref(rtdb, "workshop/participation/number"))
.then(snap => {
  if (!snap.exists()) return;
  console.log(snap.val());
  participationNum = snap.val();
  participationNumInput.value = participationNum;
});


participationNumInput.addEventListener("change", (e) => {
  participationNum = Number(e.target.value); // if empty, returns 0
  set(ref(rtdb, "workshop/participation/number"), participationNum);
  console.log(participationNum);
});

const emojiRegex = /\p{Emoji}/gu; // 'g' for global, 'u' for Unicode mode
const diapoMain = document.querySelector("#diapoMain");
let screenHeight;
let screenWidth;
(() => {
  screenHeight = window.innerHeight - 16;
  screenWidth = window.innerWidth - 16;
})();

function updateViewportVars() {
  screenHeight = window.innerHeight - 16;
  screenWidth = window.innerWidth - 16;
  document.documentElement.style.setProperty('--vh', `${screenHeight}px`);
  document.documentElement.style.setProperty('--vw', `${screenWidth}px`);
}

window.addEventListener('resize', updateViewportVars);
window.addEventListener('orientationchange', updateViewportVars);


const timeNow = document.getElementById("timeNow");
setInterval(() => {
  timeNow.innerText = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}, 1000); // 1000 = 1 second

const timeDurationShow = document.querySelector("#timeDurationShow");  //remplissage
const timeDurationShowZone = document.querySelector("#timeDurationShowZone");  //encadré pour le remplissage
const timeDurationShowZoneWidth = getComputedStyle(timeDurationShowZone).width;  //largeur de l'encadré
const totalWidthNum = parseFloat(getComputedStyle(timeDurationShowZone).width);  //largeur de l'encadré; chiffre seulement (sans l'unité "px")
//document.getElementById("timeDurationShow").innerText = timeDurationShowZoneWidth;

const intervalInput = document.querySelector("#intervalInput");
let interval = intervalInput.value * 60 * 1000; // la value est en minute; on le met en secondes

const timeDurationStartInput = document.querySelector("#timeDurationStartInput");  // input pour l'heure de début
const timeDurationEndInput = document.querySelector("#timeDurationEndInput");  // input pour l'heure de fin
let totalDuration = 0; 
let timeDurationAnimation;




// let startTime = timeDurationStartInput.value;  // or localStorage
// let endTime = timeDurationEndInput.value;  // or localStorage

// let totalDuration = durationCalculation(startTime, endTime);
// let totalWidthNum = parseFloat(timeDurationShowZoneWidth);  // or parseFloat(getComputedStyle(timeDurationShowZone).width)
// let pxPerSec = totalWidthNum * 1000 / totalDuration;
// let pastDuration = durationCalculation(startTime, new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
// let pastWidth =  



timeDurationStartInput.value = localStorage.getItem("WCTimeStart") && localStorage.getItem("WCTimeStart") !== "" ? localStorage.getItem("WCTimeStart") : "";   //on met la valeur du localStorage (si y'en a une) dans l'input de start

timeDurationEndInput.value = localStorage.getItem("WCTimeEnd") && localStorage.getItem("WCTimeEnd") !== "" ? localStorage.getItem("WCTimeEnd") : "";   //on met la valeur du localStorage (si y'en a une) dans l'input de end
timeDurationInputUpdate();

function timeDurationInputUpdate(){
  timeDurationStartInput.classList.toggle("empty", timeDurationStartInput.value === "");
  timeDurationEndInput.classList.toggle("empty", timeDurationEndInput.value === "");
};

timeDurationStartInput.addEventListener("input", () => {
  timeDurationInputUpdate();
  localStorage.setItem("WCTimeStart", timeDurationStartInput.value);
  timeDurationSetting();
});
timeDurationEndInput.addEventListener("input", () => {
  timeDurationInputUpdate();
  localStorage.setItem("WCTimeEnd", timeDurationEndInput.value);
  timeDurationSetting();
});

function timeDurationSetting(){
  if(timeDurationStartInput.value !== "" 
    && timeDurationEndInput.value !== ""
    && timeDurationStartInput.value <= new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    && timeDurationEndInput >= new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  ){
    totalDuration = durationCalculation(timeDurationStartInput.value, timeDurationEndInput.value);
    let pastDuration = durationCalculation(timeDurationStartInput.value, new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    let pastWidth = totalWidthNum * pastDuration / totalDuration;
    let restDuration = totalDuration - pastDuration;
    updateRigs();
    timeDurationAnimation = timeDurationShow.animate([{width: pastWidth + "px"},{width: timeDurationShowZoneWidth}], restDuration);
  } else{
    timeDurationShow.style.width = "0";
    timeDurationAnimation?.cancel();
    removeRigs();
  };
};

timeDurationSetting();

intervalInput.addEventListener("change", () => {
  interval = intervalInput.value !== null ? intervalInput.value * 60 * 1000 : 300000; // la value est en minute => on le met en secondes ; si la value est null, on met 5 min (300 000 secondes)
  updateRigs();
});

function updateRigs(){
  //on enlève les rigs déjà là
  removeRigs();
  const nbrOfSection = (totalDuration / interval);
  const nbrOfRig = nbrOfSection - 1;
  const rigWidth = 2;
  const sectionWidth = (totalWidthNum - (nbrOfRig * rigWidth)) / nbrOfSection;
  for(let r = 0; r < nbrOfRig; r++){
    let left = (sectionWidth * (r + 1)) + (r * rigWidth);
    timeDurationShowZone.insertAdjacentHTML("beforeend", `<span class="rig" style="left: ${left}px"></span>`);
  };
};

function removeRigs(){
  let allRigs = timeDurationShowZone.querySelectorAll(".rig");
  allRigs.forEach(rig => {
    rig.remove();
  });
};
  
function resetLocalTime(){
  timeDurationStartInput.value = "";
  timeDurationEndInput.value = "";
  timeDurationInputUpdate();
  localStorage.clear();
  timeDurationShow.style.width = "0";
  timeDurationAnimation?.cancel();
  removeRigs();
};
window.resetLocalTime = resetLocalTime;

function durationCalculation(startV, endV){
  let start = startV.split(":");
  let end = endV.split(":");
  let startDate = new Date(0, 0, 0, start[0], start[1], 0);
  let endDate = new Date(0, 0, 0, end[0], end[1], 0);
  return endDate.getTime() - startDate.getTime();
};

function handleFeedback(need, info){
  switch(need){
    case "cs":
      currentSlideSetting(info);
      break;
    case "wddc":
      wordDropdownCreation(info);
      break;
    case "sbf":
      stepButtonFixing(info);
      break;
    case "newStep":
      showStepAndFixButtons(info);
      break;
    case "oldStep":
      hidStepAndFixButtons(info);
      break;
    case "all":
      allSlidesCreation(info.slides);
      currentSlideSetting(info.current); //object
      break;
    case "display":
      currentQuestionID = "";
      eraseParticipation();
      stepButtonFixing(info.steps); //object
      notesFilling(info.notes);
      diapoMainFilling(info.html);
      currentSlideSetting(info.current); //object

      if(info.free) {
        freeStep = 0;
        addingStuff(); //freeStyle
      };
      if(info.question) {
        getQuestionID(info.question);
        activateAnswersListeners();
        sendQuestion(info.question); //array
      };
      if(info.words) {
        wordDropdownCreation(); //array
      };
      if(info.phrases) {
        toUnveilDropdownCreation(); //array of objects
      };   
      break;
    case "refresh":
      currentQuestionID = "";
      eraseParticipation();
      allSlidesCreation(info.slides); //array of objects
      stepButtonFixing(info.steps); //object
      notesFilling(info.notes);
      diapoMainFilling(info.html);
      currentSlideSetting(info.current); //object
      
      if(info.free) {
        freeStep = 0;
        addingStuff(); //freeStyle
      };
      if(info.question) {
        getQuestionID(info.question);
        activateAnswersListeners();
        sendQuestion(info.question); //array
      };
      if(info.words) {
        wordDropdownCreation(); //array
      };
      if(info.phrases) {
        toUnveilDropdownCreation(); //array of objects
      };
      break;
    default:
      console.log(need, info);
      break;
  };
};

// let currentSlideInfo = {
//     num: sectionShowed.dataset.slide,
//     titre: sectionShowed.dataset.titre,
//     type: sectionShowed.dataset.type
//   };

function eraseAllAnswers(){
  set(ref(rtdb, "workshop/participation/answer"), null);
};
window.eraseAllAnswers = eraseAllAnswers;

function eraseParticipation(){
  set(ref(rtdb, "workshop/participation/question"), null); 
  set(ref(rtdb, "workshop/participation/answer"), null); 
  // we keep participation/number!
};

const notes = document.querySelector("#notes");

function notesFilling(html){
  notes.innerHTML = "";
  if(notes !== ""){
    notes.innerHTML = html;
  };
};

function diapoMainFilling(html){

  diapoMain.innerHTML = "";
  diapoMain.innerHTML = html;
  const cloudBoardTotal = diapoMain.querySelector("#cloudBoardTotal");
  if(cloudBoardTotal){
    cloudBoardTotal.remove();
  };
};


// window.makeThisAppear = function (el) {
//   const uuid = el.dataset.uuid;

//   let infoToSend = {
//     action: "makeThisAppear",
//     data: uuid
//   };
//   sendActionData(infoToSend);
// };


function currentSlideSetting(info){
  console.log(info);

  document.querySelector(`#mini${info.num}`).checked = true;
  centerActiveMiniSlide();

  let nombreSlides = allSlides.length;
  let numeroSlide = Number(info.num);
  document.querySelector("#pagePrev").disabled = numeroSlide == 1 ? true : false;
  document.querySelector("#pageNext").disabled = numeroSlide == nombreSlides ? true : false;

};

function allSlidesCreation(info){
  allSlides = info;
  let allDivs = allSlides.map(slide => {
    return `<input type="radio" name="miniSlides" id="mini${slide.num}" value="${slide.num}" class="displayNone" /><label for="mini${slide.num}" class="miniSlide"><span class="miniTitre">${slide.titre}</span><span class="miniType">${slide.type}</span></label>`;
  }).join("");
  document.querySelector("#allPages").innerHTML = allDivs;
  //allMiniSlides = document.querySelectorAll(".miniSlide");
  document.querySelectorAll('input[type="radio"][name="miniSlides"]').forEach(radio => {
    radio.addEventListener("change", event => {
      if (event.target.checked) {
        //center to that slide
        centerActiveMiniSlide();
         //send control to get that slide
        let slideNum = radio.value; 
        diapoMain.innerHTML = "";
        let infoToSend = {
          action: "thisSlide",
          data: slideNum
        };
        sendActionData(infoToSend);
      };
    });
  });
};

function centerActiveMiniSlide() {
  const checkedRadio = document.querySelector(
    '#allPages input[type="radio"]:checked'
  );
  if (!checkedRadio) return;
  const label = checkedRadio.nextElementSibling;
  if (!label) return;
  label.scrollIntoView({
    behavior: 'smooth',
    inline: 'center',
    block: 'nearest'
  });
};


// /* Optional: keep centered on resize */
// window.addEventListener('resize', centerActiveMiniSlide);

// /* Optional: initial centering on load */
// window.addEventListener('load', centerActiveMiniSlide);

function stretchIt(){
  document.querySelector("#pages").classList.add("stretched");
  document.querySelector("#stretch").classList.add("displayNone");
  document.querySelector("#shrink").classList.remove("displayNone");
};
window.stretchIt = stretchIt;
function shrinkIt(){
  document.querySelector("#pages").classList.remove("stretched");
  document.querySelector("#shrink").classList.add("displayNone");
  document.querySelector("#stretch").classList.remove("displayNone");
  centerActiveMiniSlide();
};
window.shrinkIt = shrinkIt;

function slideNext(){
  diapoMain.innerHTML = "";
  sendAction("slideNext");
};
window.slideNext = slideNext;

function slidePrev(){
  diapoMain.innerHTML = "";
  sendAction("slidePrev");
};
window.slidePrev = slidePrev;

function addingSlide(){
  sendAction("addingSlide");
};
window.addingSlide = addingSlide;

function stepNext(){
  sendAction("stepNext");
};
window.stepNext = stepNext;

function showStepAndFixButtons(info){
  // info = { sBS: stepButtonStates, sSU: shownStepUUID };
  // stepButtonStates = { next: nextState, prev: prevState };
  info.sSU.forEach(suuid => {
    diapoMain.querySelector(`[data-uuid="${suuid}"]`).classList.add("shown");
  });
  stepButtonFixing(info.sBS);
};

function stepPrev(){
  sendAction("stepPrev");
};
window.stepPrev = stepPrev;

function hidStepAndFixButtons(info){
  // info = { sBS: stepButtonStates, hSU: hiddenStepUUID };
  // stepButtonStates = { next: nextState, prev: prevState };
  info.hSU.forEach(suuid => {
    diapoMain.querySelector(`[data-uuid="${suuid}"]`).classList.remove("shown");
  });  
  stepButtonFixing(info.sBS);
}

function stepButtonFixing(info){
  let nextState = info.next;
  let prevState = info.prev;
  document.querySelector("#diapoActionsNext").disabled = nextState ? false : true;
  document.querySelector("#diapoActionsPrev").disabled = prevState ? false : true;
};

function addingStuff(){
  const addingForm = document.querySelector("#addingForm");
  if(!addingForm) return
  addingForm.addEventListener("submit", (e) => {
    e.preventDefault();
    let addingText = addingForm.elements.addingText.value;
    let addingStyle = addingForm.elements.addingStyle.value;
    if(addingText && addingStyle){
      //now we send these info to workshop so that it'll insert it in the diapo, and, ideally, we also add them in the showing section of 
      let addingUUID = crypto.randomUUID();
      let infoToSend = {
        action: "addingStuff",
        data: {
          text: addingText,
          style: addingStyle,
          step: freeStep,
          uuid: addingUUID
        }
      };
      sendActionData(infoToSend);
      diapoMain.insertAdjacentHTML("beforeend", `<${addingStyle} data-step="${freeStep}" data-uuid="${addingUUID}" class="shown">${addingText}</${addingStyle}>`);
      freeStep++;
    };
    
  });
};

function clickClass(thisOne){
  const newClass = thisOne.dataset.clickclass;
  const thisUUID = thisOne.dataset.uuid;
  if(newClass === "badAnswer"){
    const userID = thisOne.dataset.user;
    remove(ref(rtdb, `workshop/participation/answer/${currentQuestionID}/${userID}`));
  } else{
    if(thisOne.classList.contains("clickClassed")){
      thisOne.classList.remove(newClass, "clickClassed");
    } else{
      thisOne.classList.add(newClass, "clickClassed");
    };
    let infoToSend = {
      action: "clickClass",
      data: {
        class: newClass,
        uuid: thisUUID
      }
    };
    sendActionData(infoToSend);
  };
};
window.clickClass = clickClass;

function wordDropdownCreation(){
  // let wordDropdownOptions = words.map(group => {
  //   let title = group[0];
  //   let options = group.map((word, idx) => {
  //     if(idx !== 0){
  //       return `<option value="${word.match(emojiRegex) ? word.match(emojiRegex) : word.replaceAll(`"`, `'`)}">${word}</option>`;
  //     };
  //   }).join("");
  //   return `<optgroup label="${title}">
  //     ${options}
  //   </optgroup>`;
  // }).join("");

  // diapoMain.innerHTML = `<select class="selectTheirChoice" id="wordDropdown">
  //     <option value="">--Options--</option>
  //     ${wordDropdownOptions}
  //   </select>
  //   <input class="addTheirChoice" id="wordInput" type="text"></input>`;

  // diapoMain.querySelector("select").innerHTML = `
  //     <option value="">--Options--</option>
  //     ${wordDropdownOptions}`;
    
  let action = "rain";
  activateSelector(action);

  activateInputAdder(action);
  console.log("words == true; everything's activated");
};

function toUnveilDropdownCreation(){
  // let phrasesDropdownOptions = phrases.map((sentence) => {
  //   return `<option value="${sentence.code}">${sentence.phrase}</option>`;
  // }).join("");

  // diapoMain.innerHTML = `<select class="selectTheirChoice" id="phraseDropdown"">
  //     <option value="">--Options--</option>
  //     ${phrasesDropdownOptions}
  //   </select>
  //   <input class="addTheirChoice" id="phraseInput" type="text"></input>`;
    
    let action = "unveilIt";
    activateSelector(action);

    let action2 = "addWisdom";
    activateInputAdder(action2)
 
};

function activateSelector(action){
  let selector = diapoMain.querySelector("select.selectTheirChoice");
  selector.addEventListener("change",  () => {
    let value = selector.value.replaceAll(`'`, `"`);
    console.log(value);
    let infoToSend = {
      action: action, //rain or unveilIt or addWisdom
      data: value
    };
    sendActionData(infoToSend);
    removeOption(value);
    selector.value = "";
  });

};
function activateInputAdder(action){
  let adder = diapoMain.querySelector("input.addTheirChoice");
  adder.addEventListener("change", () => {
    let infoToSend = {
      action: action,
      data: adder.value
    };
    sendActionData(infoToSend);
    adder.value = "";
  });
};

//MARK: Participation

function getQuestionID(questionHTML){
  const tempTemplate = document.createElement("template");
  tempTemplate.innerHTML = questionHTML;

  currentQuestionID = tempTemplate.content.querySelector("form.answeringForm").dataset.uuid;
};

function sendQuestion(question){
  set(ref(rtdb, "workshop/participation/question"), {
    data: question,
    timestamp: Date.now()
  });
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
    const el = diapoMain.querySelector(`[data-user="${answer.userID}"]`);
    if(el){ // if so, then make sure the innerText === answer.answer
      el.innerText = answer.answer;
    } else{ // if not, add it
      diapoMain.insertAdjacentHTML("beforeend", `<p data-user="${answer.userID}" data-clickclass="badAnswer" onclick="clickClass(this)" class="shown">${answer.answer}</p>`);
    };
  });

  onChildChanged(ref(rtdb, `workshop/participation/answer/${currentQuestionID}`), (snap) => {
    const answer = { user: snap.key, ...snap.val() };
    console.log(answer);
    // check if there is already an element with the data-userID="${answer.user}"
    const el = diapoMain.querySelector(`[data-user="${answer.userID}"]`);
    if(el){ // if so, then update the innerText with answer.answer
      el.innerText = answer.answer;
    } else{ // if not, add it
      diapoMain.insertAdjacentHTML("beforeend", `<p data-user="${answer.userID}" data-clickclass="badAnswer" onclick="clickClass(this)" class="shown">${answer.answer}</p>`);
    };
  });

  onChildRemoved(ref(rtdb, `workshop/participation/answer/${currentQuestionID}`), (snap) => {
    const answer = { user: snap.key, ...snap.val() };
    console.log(answer);
    // make sure there is already an element with the data-userID="${answer.userID}"
    const el = diapoMain.querySelector(`[data-user="${answer.userID}"]`);
    if(el){// if so, then remove it
      el.remove();
    };
  });
};







function sendActionData({action, data}){
  set(ref(rtdb, "workshop/control"), {
    action: action,
    data: data,
    timestamp: Date.now()
  });
};
function removeOption(option){
  diapoMain.querySelector(`option[value="${option.replaceAll(`"`, `'`)}"]`).remove();
};

function sendAction(action){
  set(ref(rtdb, "workshop/control"), {
    action: action,
    timestamp: Date.now()
  });
};

// document.querySelector("#fullScreenCB").addEventListener("change", ev => {
//   if(ev.target.checked){
//     fullscreen()
//   } else{
//     exitFullscreen()
//   };
// });

// function fullscreen(){
//   sendAction("fs");
// };

// function exitFullscreen() {
//   sendAction("efs");
// };

set(ref(rtdb, "workshop/control"), null);
set(ref(rtdb, "workshop/feedback"), null);

onValue(ref(rtdb, "workshop/feedback"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  handleFeedback(data.need, data.info);

  set(ref(rtdb, "workshop/feedback"), null);
});

// let questionSentAt = Date.now(); //add this whenever you get on the question slide
// onValue(ref(rtdb, "workshop/participation/answer"), (snapshot) => { // Ce que les participants envoi
//   const data = snapshot.val();
//   if (!data) return;

//   // if (data.timestamp < questionSentAt) {
//   //   // old command → start fresh
//   //   set(ref(rtdb, "workshop/participation/answer"), null);
//   //   return;
//   // }; //else wait for the next command

//   // handleParticipation(data.user, data.answer); //if we ever get more than one way to receiveParticipation
//   receiveParticipation(data.user, data.answer);

//   set(ref(rtdb, "workshop/participation/answer"), null);
// });

function askRefresh(){
  sendAction("refresh");
};
window.askRefresh = askRefresh;
askRefresh();






document.body.style.visibility = "visible";
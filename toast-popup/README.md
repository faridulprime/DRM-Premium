# Toast Popup — Design 08 Top Banner

সাইটের একমাত্র toast। সব নিয়ম শুধু এই folder-এ: `toast-popup.html/css/js`।
পুরো প্রস্থ জুড়ে উপর থেকে নেমে আসে (green success / red error / orange warning),
icon + title + sub + optional action বাটন (View → Opened ✓) + close।
4.5s পরে নিজে বন্ধ হয়, hover-এ timer থামে, action চাপলে done state দেখিয়ে 1.8s-এ বন্ধ।

ব্যবহার: `DRMToast.show({type:"success",title:"Copy Successfully",sub:"...",action:{label:"View",doneLabel:"Opened ✓",onClick:fn}})`
সহজ: `DRMToast.show("Chat deleted.")` / `DRMToast.show("Failed","error")`

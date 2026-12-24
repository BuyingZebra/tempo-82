'use strict';
// Works out the page's figures beside the page, so that the clock never waits for them.
importScripts('data.js','crystal.js','panel.js');
onmessage=({data})=>postMessage(Panel.measure(...data));

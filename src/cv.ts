import cv from "@techstark/opencv-js";
// Keep Emscripten's self-resolving thenable off the module namespace.
// Promise resolution would otherwise repeatedly unwrap cv.then.
export const runtime = { cv };

---
layout: ../../Post.astro
title: How I kept study material out of my public exam simulator
description: Separating the quiz engine from private study content in a public release.
date: "2026-12-22"
category: SOFTWARE
---
I wanted to share my CEH practice app so other learners could use it with their own questions. That left a practical problem. How could someone try the simulator from a fresh download that contained no study material?

## Make the questions an input

The learner starts a local Python server with the path to a JSON file, then opens the quiz in a browser. The file can stay outside the project folder. That decision makes the interface reusable across subjects. It also means a new contributor can work on the quiz experience without needing my course materials.

A useful test is to invent a tiny practice quiz. For example, ask which file format the simulator accepts, with JSON as the correct answer. Start a session, choose a wrong answer and check how the result is explained. Repeat with the correct answer. Two short runs tell you more about the feedback screen than loading hundreds of questions and checking that the page opens.

## Review the release separately

The public release contains code only. My checklist for the next release starts with downloading the source archive and checking its contents. Then I can unpack it in a clean folder and run the simulator with the invented quiz. This also catches accidental dependencies on files that exist only on my machine.

[View the public simulator source](https://github.com/virutoo/ceh-v13-exam-simulator)

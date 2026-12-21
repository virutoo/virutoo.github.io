---
layout: ../../Post.astro
title: What a permissions graph can tell you about access
description: A small example of nested group membership and the limits of graph reachability.
date: "2026-12-22"
category: IDENTITY
---
Imagine reviewing access to a shared reports folder. The permissions list names Finance Readers. Priya works in Operations. Should you expect her to be able to read the reports?

## Follow the membership links

Suppose Priya belongs to Monthly Reporting, and Monthly Reporting belongs to Finance Readers. Draw an arrow from each member to its parent group. Then draw a different kind of arrow from Finance Readers to the folder, labelled “can read”.

The graph gives the reviewer a concrete question to take to the folder owner. Should everyone in Monthly Reporting inherit access, including people outside Finance?

## Keep the labels visible

A chart that treats every arrow as equivalent can mislead the reviewer. A group manager and a group member may both connect to the same node, yet those relationships mean different things. Even a valid membership chain can leave out details such as explicit denials or an outdated directory export.

For a useful review, I want the diagram to show the relationship type, the source of each record and when it was collected. That gives someone else enough context to check the conclusion.

[Explore AD Attack Path Analyzer on GitHub](https://github.com/virutoo/ad-attack-path-analyzer)

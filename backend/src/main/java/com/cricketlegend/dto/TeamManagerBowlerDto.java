package com.cricketlegend.dto;

/**
 * docs/specs/164 rule 16: one suggested bowler on the team manager's match page. Full names, no ids. Never sent on any
 * parent or player read.
 */
public record TeamManagerBowlerDto(int position, String firstName, String lastName, Integer plannedOvers, String note) {}

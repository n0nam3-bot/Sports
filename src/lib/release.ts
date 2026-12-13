export const RELEASE = {
  version: "5.10.7",
  name: "Automatic Scroll to Selected Ledger Date",
  built: "2026-12-12",
  sports: ["NBA", "NFL", "NCAAF", "NCAAB", "MLB", "NHL", "UFC", "DWCS", "PFL"],
  features: {
    // engine
    marketAnchoredModel: true,
    vigFreeBaseline: true,
    noForcedCard: true,
    fractionalKellyStaking: true,
    convergenceRequired: true,
    trackRecordGating: true,
    boundedLlmReview: true,
    leans: true,
    funnelDiagnostics: true,
    puckLineIntegrity: true,
    ledgerAwareReruns: true,
    forecastEveryGame: true,
    // agents (5.5.0)
    versionedPlaybooks: true,
    playbookLadders: true,
    honestAgentPrompts: true,
    // ledger (5.5.1)
    ledgerExport: true,
    // MMA
    mmaJointModel: true,
    mmaMoneyline: true,
    mmaTotalRounds: true,
    mmaGoesDistance: true,
    mmaStartRound: true,
    mmaFinishSpread: true,
    mmaMethodOfVictory: true,
    mmaSigStrikes: true,
    mmaTakedowns: true,
    // product
    personalBetTracker: true,
    pricePageProvenance: true,
    disciplineDial: true,
    marketFocus: true,
    privateWorkspaces: true,
    duplicateProtection: true,
    ledgerLogSplit: true,
    ledgerHidesCarriedReferences: true,
    scoreboard: true,
    dailyForecastJob: true,
    byoAiKeys: true,
    // infrastructure (5.5.2)
    mobileZipUpdates: true,
    // product (5.6.0)
    warRoomForecastAnalysisCards: true,
    scoreboardPregameMoneylines: true,
    forecastOddsProviderSnapshots: true,
    historicalFairMoneylineFallback: true,
    // product (5.7.0)
    tonightsBoardPregameMoneylines: true,
    ledgerDateGrouping: true,
    logCarriedReferenceLabels: true,
    // product (5.8.0)
    fullPregameMarketSnapshots: true,
    savedSpreadTotalAndTeamTotals: true,
    singleOpenLedgerDateAccordion: true,
    scoreboardMlConfidenceBySport: true,
    // product (5.8.1)
    pregameCombatMarketSnapshots: true,
    dailyJobPregameMarketCapture: true,
    scoreboardSettledMoneylineBetRecord: true,
    scoreboardBetCalibrationBands: true,
    compactSportForecastAccuracy: true,
    scoreboardSharedForecastAccuracyVisuals: true,
    scoreboardPlainLanguageForecastLabels: true,
    // strategy remediation (5.9.0)
    evenSlateInjurySampling: true,
    unknownInjuryRiskGuardrail: true,
    verifiedSidePriceOnly: true,
    reviewerKeepAttribution: true,
    agentRunActivityTelemetry: true,
    playbookReevaluationWithoutPendingBets: true,
    totalMarketConfirmationDiagnostics: true,
    // forecast record integrity (5.9.1)
    teamForecastPregameMoneylineSnapshots: true,
    // strategy evidence (5.10.0)
    standardLooseShadowCards: true,
    strictStandardLooseShadowCards: true,
    reviewerTrimVetoShadowOutcomes: true,
    preReviewCandidateEligibilityTracking: true,
    shadowSettlementUsesProductionGradingRules: true,
    shadowRosterAggregateOnly: true,
    shadowBookPricedYieldOnly: true,
    shadowInsertTimestampDateContract: true,
    dailyLedgerWinLossAndUnits: true,
    warRoomCommissionerSummaryDisclosure: true,
    ledgerCommissionerSummaryDisclosure: true,
    neutralLedgerCommissionerDisclosure: true,
    ledgerAutoScrollToSelectedDate: true,
  },
  mmaOdds: {
    source: "model (ESPN moneyline used when published)",
    reason:
      "ESPN publishes no sportsbook price for most MMA markets, so UFC/DWCS/PFL picks are model-priced: each states our probability, our fair price and the worst price at which it is still a play. If ESPN does publish a bout moneyline, it is matched to fighters by athlete id and used as a real price.",
  },
} as const;

export const RELEASE_LABEL = `v${RELEASE.version} · ${RELEASE.name}`;

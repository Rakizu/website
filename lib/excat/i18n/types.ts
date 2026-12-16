// SPDX-License-Identifier: MIT

export type ExcatLocale = 'id' | 'en';

export type ExcatDockTabId =
  | 'media'
  | 'audio'
  | 'text'
  | 'stickers'
  | 'effects'
  | 'transitions'
  | 'filters'
  | 'adjust'
  | 'templates';

export interface ExcatMessages {
  readonly common: {
    readonly menu: string;
    readonly saved: string;
    readonly cancel: string;
    readonly close: string;
    readonly delete: string;
    readonly open: string;
    readonly create: string;
    readonly add: string;
    readonly apply: string;
    readonly enable: string;
    readonly disable: string;
    readonly comingSoonPart: string;
  };
  readonly topBar: {
    readonly projectsTooltip: string;
    readonly saveLabel: string;
    readonly saveTooltip: string;
    readonly guideLabel: string;
    readonly guideTooltip: string;
    readonly undoTooltip: string;
    readonly redoTooltip: string;
    readonly exportLabel: string;
    readonly exportTooltip: string;
    readonly langToggleTooltip: string;
    readonly mobileMonitor: string;
    readonly mobileAssets: string;
    readonly mobileInspector: string;
  };
  readonly dock: {
    readonly tabs: Readonly<Record<ExcatDockTabId, string>>;
    readonly subAll: string;
    readonly subVideo: string;
    readonly subAudio: string;
    readonly subImage: string;
    readonly subSpeech: string;
    readonly importMediaBtn: string;
    readonly importSrtBtn: string;
    readonly importCapCutBtn: string;
    readonly mediaEmptyHint: string;
    readonly selectClipForFx: string;
    readonly studioLutLabel: string;
    readonly studioLutDesc: string;
    readonly addTitleBtn: string;
    readonly addCaptionBtn: string;
    readonly stickersHeading: string;
    readonly whisperBtn: string;
    readonly beatBtn: string;
    readonly voiceCleanBtn: string;
    readonly sfxSectionHint: string;
    readonly templatesHint: string;
    readonly filtersHint: string;
    readonly adjustHint: string;
    readonly addToTimelineTip: string;
    readonly nonH264Warning: string;
  };
  readonly monitor: {
    readonly proxyScrub: string;
    readonly originalHd: string;
    readonly toStartTip: string;
    readonly prevFrameTip: string;
    readonly playPauseTip: string;
    readonly nextFrameTip: string;
    readonly snapshotLabel: string;
    readonly snapshotTip: string;
    readonly emptyCanvasHint: string;
  };
  readonly timeline: {
    readonly trackHeader: string;
    readonly splitLabel: string;
    readonly splitTip: string;
    readonly deleteLabel: string;
    readonly deleteTip: string;
    readonly markerLabel: string;
    readonly markerTip: string;
    readonly magnetLabel: string;
    readonly magnetTip: string;
    readonly snapTip: string;
    readonly linkageTip: string;
    readonly zoomInTip: string;
    readonly zoomOutTip: string;
    readonly muteTrackTip: string;
    readonly hideTrackTip: string;
    readonly lockTrackTip: string;
  };
  readonly inspector: {
    readonly detailsTitle: string;
    readonly clipPropsTitle: string;
    readonly widthPx: string;
    readonly heightPx: string;
    readonly fpsLabel: string;
    readonly bgColorLabel: string;
    readonly scaleLabel: string;
    readonly rotationLabel: string;
    readonly opacityLabel: string;
    readonly posXLabel: string;
    readonly posYLabel: string;
    readonly speedLabel: string;
    readonly volumeLabel: string;
    readonly textSection: string;
    readonly keyframeTip: string;
    readonly removeFxTip: string;
  };
  readonly modals: {
    readonly projectTitle: string;
    readonly newProjectHeading: string;
    readonly projectNamePlaceholder: string;
    readonly saveFolderBtn: string;
    readonly openFolderBtn: string;
    readonly exportZipBtn: string;
    readonly importZipBtn: string;
    readonly importCapCutFull: string;
    readonly opfsRecentsHeading: string;
    readonly opfsEmpty: string;
    readonly exportTitle: string;
    readonly resolutionLabel: string;
    readonly formatLabel: string;
    readonly codecLabel: string;
    readonly qualityLabel: string;
    readonly bitrateLabel: string;
    readonly includeAudioLabel: string;
    readonly exportApartLabel: string;
    readonly exportingBtn: string;
    readonly exportPrefix: string;
    readonly checkBrowserTag: string;
    readonly qualityDraft: string;
    readonly qualityStd: string;
    readonly qualityHigh: string;
    readonly qualityMaster: string;
    readonly qualityCbr: string;
    readonly heavyModelBlocked: string;
  };
  readonly guide: {
    readonly modalTitle: string;
    readonly tabFlow: string;
    readonly tabShortcuts: string;
    readonly tabIcons: string;
    readonly replayTourBtn: string;
    readonly tourBadge: string;
    readonly tourPrev: string;
    readonly tourNext: string;
    readonly tourFinish: string;
    readonly tourSkip: string;
  };
}

export interface FreeflixInfo {
  ProductName: string;
  Tagline: string;
  ServerDisplayName: string;
  AllowSelfRegistration: boolean;
  EngineName: string;
  EngineLicense: string;
  Attribution: string;
  HasUsers: boolean;
}

export interface FreeflixSettings {
  AllowSelfRegistration: boolean;
  ServerDisplayName: string;
  Tagline: string;
}

export interface PublicSystemInfo {
  ServerName: string;
  Version: string;
  ProductName: string;
  Id: string;
  StartupWizardCompleted: boolean;
  LocalAddress?: string;
}

export interface SystemInfo extends PublicSystemInfo {
  OperatingSystem?: string;
  OperatingSystemDisplayName?: string;
  Architecture?: string;
  SystemArchitecture?: string;
  HasPendingRestart?: boolean;
  CanSelfRestart?: boolean;
  CachePath?: string;
  ProgramDataPath?: string;
  WebPath?: string;
  EncoderLocation?: string;
}

export interface UserPolicy {
  IsAdministrator: boolean;
  IsDisabled?: boolean;
  IsHidden?: boolean;
  EnableMediaPlayback?: boolean;
  EnableAudioPlaybackTranscoding?: boolean;
  EnableVideoPlaybackTranscoding?: boolean;
  EnableContentDownloading?: boolean;
  EnableAllFolders?: boolean;
}

export interface UserConfiguration {
  AudioLanguagePreference?: string;
  SubtitleLanguagePreference?: string;
  SubtitleMode?: string;
  PlayDefaultAudioTrack?: boolean;
  DisplayMissingEpisodes?: boolean;
}

export interface UserDto {
  Id: string;
  Name: string;
  ServerId?: string;
  HasPassword?: boolean;
  PrimaryImageTag?: string;
  LastLoginDate?: string;
  LastActivityDate?: string;
  Policy?: UserPolicy;
  Configuration?: UserConfiguration;
}

export interface AuthSession {
  AccessToken: string;
  User: UserDto;
  ServerId?: string;
}

export interface UserItemData {
  PlaybackPositionTicks?: number;
  PlayCount?: number;
  IsFavorite?: boolean;
  Played?: boolean;
  PlayedPercentage?: number;
  LastPlayedDate?: string;
}

export interface MediaStream {
  Index: number;
  Type: 'Video' | 'Audio' | 'Subtitle' | 'EmbeddedImage' | 'Data' | 'Lyric';
  Codec?: string;
  Language?: string;
  DisplayTitle?: string;
  Title?: string;
  IsDefault?: boolean;
  IsExternal?: boolean;
  Width?: number;
  Height?: number;
  BitRate?: number;
  Channels?: number;
}

export interface MediaSourceInfo {
  Id: string;
  Name?: string;
  Path?: string;
  Container?: string;
  Size?: number;
  Bitrate?: number;
  RunTimeTicks?: number;
  SupportsDirectPlay?: boolean;
  SupportsDirectStream?: boolean;
  SupportsTranscoding?: boolean;
  MediaStreams?: MediaStream[];
}

export interface PersonInfo {
  Name: string;
  Id?: string;
  Role?: string;
  Type?: string;
  PrimaryImageTag?: string;
}

export interface BaseItemDto {
  Id: string;
  Name: string;
  OriginalTitle?: string;
  Type: string;
  Overview?: string;
  Taglines?: string[];
  ProductionYear?: number;
  PremiereDate?: string;
  CommunityRating?: number;
  OfficialRating?: string;
  RunTimeTicks?: number;
  Genres?: string[];
  Studios?: { Name: string; Id?: string }[];
  People?: PersonInfo[];
  SeriesName?: string;
  SeriesId?: string;
  SeasonId?: string;
  SeasonName?: string;
  IndexNumber?: number;
  ParentIndexNumber?: number;
  ChildCount?: number;
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
  ParentBackdropImageTags?: string[];
  ParentBackdropItemId?: string;
  UserData?: UserItemData;
  MediaSources?: MediaSourceInfo[];
  DateCreated?: string;
  Width?: number;
  Height?: number;
  Container?: string;
}

export interface ItemsResponse {
  Items: BaseItemDto[];
  TotalRecordCount: number;
}

export interface PlaybackInfoResponse {
  MediaSources: MediaSourceInfo[];
  PlaySessionId: string;
}

export interface VirtualFolderInfo {
  Name: string;
  Locations: string[];
  CollectionType?: string;
  ItemId?: string;
  RefreshProgress?: number;
  RefreshStatus?: string;
}

export interface SessionInfo {
  Id: string;
  UserId?: string;
  UserName?: string;
  Client?: string;
  DeviceName?: string;
  DeviceId?: string;
  ApplicationVersion?: string;
  LastActivityDate?: string;
  NowPlayingItem?: BaseItemDto;
  PlayState?: {
    PositionTicks?: number;
    IsPaused?: boolean;
    PlayMethod?: string;
  };
  SupportsRemoteControl?: boolean;
  IsActive?: boolean;
}

export interface ScheduledTaskInfo {
  Id: string;
  Name: string;
  Description?: string;
  Category?: string;
  State: 'Idle' | 'Cancelling' | 'Running';
  CurrentProgressPercentage?: number;
  LastExecutionResult?: {
    StartTimeUtc?: string;
    EndTimeUtc?: string;
    Status?: string;
  };
}

export interface LogFileInfo {
  Name: string;
  Size: number;
  DateModified: string;
}

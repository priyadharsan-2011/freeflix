import type {
  AuthSession,
  BaseItemDto,
  FreeflixInfo,
  FreeflixSettings,
  ItemsResponse,
  LogFileInfo,
  PlaybackInfoResponse,
  PublicSystemInfo,
  ScheduledTaskInfo,
  SessionInfo,
  SystemInfo,
  UserDto,
  VirtualFolderInfo,
} from './types';

const SESSION_KEY = 'freeflix_session_v1';
const DEVICE_KEY = 'freeflix_device_id';

function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = 'freeflix-' + Math.random().toString(36).slice(2, 12) + '-' + Date.now().toString(36);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function authHeaderValue(token?: string): string {
  const parts = [
    'Client="FREEFLIX Web"',
    'Device="Browser"',
    `DeviceId="${getDeviceId()}"`,
    'Version="1.0.0"',
  ];
  if (token) {
    parts.push(`Token="${token}"`);
  }
  return `MediaBrowser ${parts.join(', ')}`;
}

class FreeflixApiClient {
  private token?: string;
  private serverBase = '';

  constructor() {
    const saved = loadStoredSession();
    if (saved?.AccessToken) {
      this.token = saved.AccessToken;
    }
  }

  public setToken(token?: string) {
    this.token = token;
  }

  public getToken(): string | undefined {
    return this.token;
  }

  private getApiBase(): string {
    // When served from /web/ on Jellyfin/Freeflix server, API lives at origin root
    if (this.serverBase) return this.serverBase;
    return '';
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers || {});
    if (!headers.has('Authorization')) {
      headers.set('Authorization', authHeaderValue(this.token));
    }
    if (init.body && !headers.has('Content-Type') && typeof init.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${this.getApiBase()}${path}`, {
      ...init,
      headers,
    });

    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const text = await res.text();
        if (text) {
          try {
            const parsed = JSON.parse(text);
            msg = parsed.message || parsed.title || parsed.Message || text;
          } catch {
            msg = text.slice(0, 220);
          }
        }
      } catch {
        // ignore parse failure
      }
      const err = new Error(msg) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    if (res.status === 204) return undefined as T;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      return (await res.json()) as T;
    }
    return (await res.text()) as T;
  }

  // ---- Freeflix Extensions ----
  public async getFreeflixInfo(): Promise<FreeflixInfo> {
    return this.request<FreeflixInfo>('/Freeflix/Info');
  }

  public async register(username: string, password: string): Promise<UserDto> {
    return this.request<UserDto>('/Freeflix/Register', {
      method: 'POST',
      body: JSON.stringify({ Username: username, Password: password }),
    });
  }

  public async getFreeflixSettings(): Promise<FreeflixSettings> {
    return this.request<FreeflixSettings>('/Freeflix/Settings');
  }

  public async updateFreeflixSettings(settings: FreeflixSettings): Promise<FreeflixSettings> {
    return this.request<FreeflixSettings>('/Freeflix/Settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  }

  // ---- Public & Auth ----
  public async getPublicSystemInfo(): Promise<PublicSystemInfo> {
    return this.request<PublicSystemInfo>('/System/Info/Public');
  }

  public async getPublicUsers(): Promise<UserDto[]> {
    return this.request<UserDto[]>('/Users/Public');
  }

  public async login(username: string, password: string): Promise<AuthSession> {
    const result = await this.request<AuthSession>('/Users/AuthenticateByName', {
      method: 'POST',
      body: JSON.stringify({ Username: username, Pw: password }),
    });
    this.token = result.AccessToken;
    saveStoredSession(result);
    return result;
  }

  public async logout(): Promise<void> {
    try {
      await this.request('/Sessions/Logout', { method: 'POST' });
    } catch {
      // ignore errors on logout
    }
    this.token = undefined;
    saveStoredSession(null);
  }

  public async getCurrentUser(): Promise<UserDto> {
    return this.request<UserDto>('/Users/Me');
  }

  // ---- First-time Setup Wizard ----
  public async setupFirstUser(name: string, password: string): Promise<void> {
    await this.request('/Startup/User', {
      method: 'POST',
      body: JSON.stringify({ Name: name, Password: password }),
    });
    await this.request('/Startup/Complete', { method: 'POST' });
  }

  // ---- Images ----
  public imageUrl(
    itemId: string,
    type: 'Primary' | 'Backdrop' | 'Thumb' | 'Logo' = 'Primary',
    maxWidth = 600,
    tag?: string,
  ): string {
    const qs = new URLSearchParams({ maxWidth: String(maxWidth), quality: '90' });
    if (tag) qs.set('tag', tag);
    return `${this.getApiBase()}/Items/${itemId}/Images/${type}?${qs.toString()}`;
  }

  public backdropUrl(item: BaseItemDto, maxWidth = 1600): string | null {
    if (item.BackdropImageTags && item.BackdropImageTags.length > 0) {
      return this.imageUrl(item.Id, 'Backdrop', maxWidth, item.BackdropImageTags[0]);
    }
    if (item.ParentBackdropItemId && item.ParentBackdropImageTags?.length) {
      return this.imageUrl(
        item.ParentBackdropItemId,
        'Backdrop',
        maxWidth,
        item.ParentBackdropImageTags[0],
      );
    }
    if (item.ImageTags?.Primary) {
      return this.imageUrl(item.Id, 'Primary', maxWidth, item.ImageTags.Primary);
    }
    return null;
  }

  public posterUrl(item: BaseItemDto, maxWidth = 480): string | null {
    if (item.ImageTags?.Primary) {
      return this.imageUrl(item.Id, 'Primary', maxWidth, item.ImageTags.Primary);
    }
    if (item.SeriesId) {
      return this.imageUrl(item.SeriesId, 'Primary', maxWidth);
    }
    return null;
  }

  public userImageUrl(userId: string, tag?: string): string {
    const qs = new URLSearchParams({ maxWidth: '240', quality: '90' });
    if (tag) qs.set('tag', tag);
    return `${this.getApiBase()}/Users/${userId}/Images/Primary?${qs.toString()}`;
  }

  // ---- Media Catalog ----
  private readonly defaultFields =
    'Overview,Genres,DateCreated,MediaSources,MediaStreams,PrimaryImageAspectRatio,ChildCount,People,Studios,Taglines,CommunityRating,OfficialRating,ProductionYear,RunTimeTicks,UserData';

  public async getItems(userId: string, params: Record<string, string | number | boolean | undefined>): Promise<ItemsResponse> {
    const qs = new URLSearchParams();
    qs.set('Fields', this.defaultFields);
    qs.set('EnableImageTypes', 'Primary,Backdrop,Thumb,Logo');
    qs.set('ImageTypeLimit', '1');
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return this.request<ItemsResponse>(`/Users/${userId}/Items?${qs.toString()}`);
  }

  public async getItem(userId: string, itemId: string): Promise<BaseItemDto> {
    return this.request<BaseItemDto>(`/Users/${userId}/Items/${itemId}`);
  }

  public async getResumeItems(userId: string, limit = 16): Promise<ItemsResponse> {
    const qs = new URLSearchParams({
      Limit: String(limit),
      Recursive: 'true',
      MediaTypes: 'Video',
      Fields: this.defaultFields,
    });
    return this.request<ItemsResponse>(`/Users/${userId}/Items/Resume?${qs.toString()}`);
  }

  public async getLatestItems(userId: string, includeItemTypes?: string, limit = 16): Promise<BaseItemDto[]> {
    const qs = new URLSearchParams({
      Limit: String(limit),
      Fields: this.defaultFields,
    });
    if (includeItemTypes) qs.set('IncludeItemTypes', includeItemTypes);
    return this.request<BaseItemDto[]>(`/Users/${userId}/Items/Latest?${qs.toString()}`);
  }

  public async getGenres(userId: string): Promise<ItemsResponse> {
    return this.request<ItemsResponse>(`/Genres?UserId=${userId}&SortBy=SortName&SortOrder=Ascending`);
  }

  public async getSeasons(userId: string, seriesId: string): Promise<ItemsResponse> {
    return this.request<ItemsResponse>(`/Shows/${seriesId}/Seasons?UserId=${userId}&Fields=${this.defaultFields}`);
  }

  public async getEpisodes(userId: string, seriesId: string, seasonId?: string): Promise<ItemsResponse> {
    const qs = new URLSearchParams({ UserId: userId, Fields: this.defaultFields });
    if (seasonId) qs.set('SeasonId', seasonId);
    return this.request<ItemsResponse>(`/Shows/${seriesId}/Episodes?${qs.toString()}`);
  }

  public async getSimilarItems(userId: string, itemId: string, limit = 10): Promise<ItemsResponse> {
    return this.request<ItemsResponse>(
      `/Items/${itemId}/Similar?UserId=${userId}&Limit=${limit}&Fields=${this.defaultFields}`,
    );
  }

  public async setFavorite(userId: string, itemId: string, favorite: boolean): Promise<void> {
    await this.request(`/Users/${userId}/FavoriteItems/${itemId}`, {
      method: favorite ? 'POST' : 'DELETE',
    });
  }

  public async setPlayed(userId: string, itemId: string, played: boolean): Promise<void> {
    await this.request(`/Users/${userId}/PlayedItems/${itemId}`, {
      method: played ? 'POST' : 'DELETE',
    });
  }

  // ---- Playback & Streaming ----
  public async getPlaybackInfo(userId: string, itemId: string): Promise<PlaybackInfoResponse> {
    return this.request<PlaybackInfoResponse>(`/Items/${itemId}/PlaybackInfo?UserId=${userId}`, {
      method: 'POST',
      body: JSON.stringify({
        DeviceProfile: {
          MaxStreamingBitrate: 120000000,
          DirectPlayProfiles: [
            { Container: 'mp4,m4v,webm', Type: 'Video', VideoCodec: 'h264,hevc,vp9,av1', AudioCodec: 'aac,mp3,opus,flac' },
          ],
          TranscodingProfiles: [
            {
              Container: 'ts',
              Type: 'Video',
              VideoCodec: 'h264',
              AudioCodec: 'aac,mp3',
              Protocol: 'hls',
              EstimateContentLength: false,
              EnableMpegtsM2TsMode: false,
              Context: 'Streaming',
            },
          ],
          SubtitleProfiles: [
            { Format: 'vtt', Method: 'External' },
            { Format: 'srt', Method: 'External' },
          ],
        },
      }),
    });
  }

  public directPlayUrl(itemId: string, mediaSourceId: string, container = 'mp4'): string {
    const qs = new URLSearchParams({
      Static: 'true',
      mediaSourceId,
      deviceId: getDeviceId(),
      api_key: this.token || '',
    });
    return `${this.getApiBase()}/Videos/${itemId}/stream.${container}?${qs.toString()}`;
  }

  public hlsStreamUrl(
    itemId: string,
    mediaSourceId: string,
    playSessionId: string,
    opts: { maxBitrate?: number; audioStreamIndex?: number; subtitleStreamIndex?: number; maxHeight?: number } = {},
  ): string {
    const qs = new URLSearchParams({
      mediaSourceId,
      deviceId: getDeviceId(),
      api_key: this.token || '',
      playSessionId,
      videoCodec: 'h264',
      audioCodec: 'aac',
      transcodingContainer: 'ts',
      transcodingProtocol: 'hls',
      segmentContainer: 'ts',
      minSegments: '1',
      breakOnNonKeyFrames: 'true',
      requireAvc: 'false',
    });
    if (opts.maxBitrate) qs.set('videoBitRate', String(opts.maxBitrate));
    if (opts.maxHeight) qs.set('maxHeight', String(opts.maxHeight));
    if (opts.audioStreamIndex !== undefined) qs.set('audioStreamIndex', String(opts.audioStreamIndex));
    if (opts.subtitleStreamIndex !== undefined && opts.subtitleStreamIndex >= 0) {
      qs.set('subtitleStreamIndex', String(opts.subtitleStreamIndex));
      qs.set('subtitleMethod', 'Hls');
    }
    return `${this.getApiBase()}/Videos/${itemId}/master.m3u8?${qs.toString()}`;
  }

  public subtitleVttUrl(itemId: string, mediaSourceId: string, streamIndex: number): string {
    const qs = new URLSearchParams({ api_key: this.token || '' });
    return `${this.getApiBase()}/Videos/${itemId}/${mediaSourceId}/Subtitles/${streamIndex}/0/Stream.vtt?${qs.toString()}`;
  }

  public async reportPlaying(itemId: string, mediaSourceId: string, playSessionId: string, positionTicks: number): Promise<void> {
    await this.request('/Sessions/Playing', {
      method: 'POST',
      body: JSON.stringify({
        ItemId: itemId,
        MediaSourceId: mediaSourceId,
        PlaySessionId: playSessionId,
        PositionTicks: Math.floor(positionTicks),
        IsPaused: false,
        PlayMethod: 'DirectPlay',
      }),
    });
  }

  public async reportProgress(
    itemId: string,
    mediaSourceId: string,
    playSessionId: string,
    positionTicks: number,
    isPaused: boolean,
  ): Promise<void> {
    await this.request('/Sessions/Playing/Progress', {
      method: 'POST',
      body: JSON.stringify({
        ItemId: itemId,
        MediaSourceId: mediaSourceId,
        PlaySessionId: playSessionId,
        PositionTicks: Math.floor(positionTicks),
        IsPaused: isPaused,
        EventName: 'timeupdate',
      }),
    });
  }

  public async reportStopped(itemId: string, mediaSourceId: string, playSessionId: string, positionTicks: number): Promise<void> {
    await this.request('/Sessions/Playing/Stopped', {
      method: 'POST',
      body: JSON.stringify({
        ItemId: itemId,
        MediaSourceId: mediaSourceId,
        PlaySessionId: playSessionId,
        PositionTicks: Math.floor(positionTicks),
      }),
    });
  }

  // ---- User Settings ----
  public async updatePassword(userId: string, currentPw: string, newPw: string): Promise<void> {
    await this.request(`/Users/Password?userId=${userId}`, {
      method: 'POST',
      body: JSON.stringify({ CurrentPw: currentPw, NewPw: newPw, ResetPassword: false }),
    });
  }

  public async updateUserConfiguration(userId: string, config: Record<string, unknown>): Promise<void> {
    await this.request(`/Users/Configuration?userId=${userId}`, {
      method: 'POST',
      body: JSON.stringify(config),
    });
  }

  // ---- Admin APIs ----
  public async getSystemInfo(): Promise<SystemInfo> {
    return this.request<SystemInfo>('/System/Info');
  }

  public async getAllUsers(): Promise<UserDto[]> {
    return this.request<UserDto[]>('/Users');
  }

  public async createUserAdmin(name: string, password: string): Promise<UserDto> {
    return this.request<UserDto>('/Users/New', {
      method: 'POST',
      body: JSON.stringify({ Name: name, Password: password }),
    });
  }

  public async deleteUser(userId: string): Promise<void> {
    await this.request(`/Users/${userId}`, { method: 'DELETE' });
  }

  public async setUserAdmin(userId: string, currentPolicy: Record<string, unknown>, isAdmin: boolean): Promise<void> {
    await this.request(`/Users/${userId}/Policy`, {
      method: 'POST',
      body: JSON.stringify({ ...currentPolicy, IsAdministrator: isAdmin }),
    });
  }

  public async getVirtualFolders(): Promise<VirtualFolderInfo[]> {
    return this.request<VirtualFolderInfo[]>('/Library/VirtualFolders');
  }

  public async addVirtualFolder(name: string, collectionType: string, path: string): Promise<void> {
    const qs = new URLSearchParams({ name, collectionType, refreshLibrary: 'true' });
    await this.request(`/Library/VirtualFolders?${qs.toString()}`, {
      method: 'POST',
      body: JSON.stringify({ LibraryOptions: { PathInfos: [{ Path: path }], EnableRealtimeMonitor: true } }),
    });
  }

  public async removeVirtualFolder(name: string): Promise<void> {
    const qs = new URLSearchParams({ name, refreshLibrary: 'true' });
    await this.request(`/Library/VirtualFolders?${qs.toString()}`, { method: 'DELETE' });
  }

  public async scanLibraries(): Promise<void> {
    await this.request('/Library/Refresh', { method: 'POST' });
  }

  public async getSessions(): Promise<SessionInfo[]> {
    return this.request<SessionInfo[]>('/Sessions');
  }

  public async sendRemotePlay(sessionId: string, itemId: string): Promise<void> {
    await this.request(`/Sessions/${sessionId}/Playing?PlayCommand=PlayNow&ItemIds=${itemId}`, {
      method: 'POST',
    });
  }

  public async stopRemoteSession(sessionId: string): Promise<void> {
    await this.request(`/Sessions/${sessionId}/Playing/Stop`, { method: 'POST' });
  }

  public async getScheduledTasks(): Promise<ScheduledTaskInfo[]> {
    return this.request<ScheduledTaskInfo[]>('/ScheduledTasks');
  }

  public async runScheduledTask(taskId: string): Promise<void> {
    await this.request(`/ScheduledTasks/Running/${taskId}`, { method: 'POST' });
  }

  public async getLogs(): Promise<LogFileInfo[]> {
    return this.request<LogFileInfo[]>('/System/Logs');
  }

  public async getLogContent(name: string): Promise<string> {
    return this.request<string>(`/System/Logs/Log?name=${encodeURIComponent(name)}`);
  }

  public async getCounts(): Promise<{ MovieCount: number; SeriesCount: number; EpisodeCount: number; ItemCount: number }> {
    return this.request('/Items/Counts');
  }
}

export const api = new FreeflixApiClient();

export function formatRuntime(ticks?: number): string {
  if (!ticks || ticks <= 0) return '';
  const totalMinutes = Math.round(ticks / 600_000_000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function ticksToSeconds(ticks?: number): number {
  return ticks ? ticks / 10_000_000 : 0;
}

export function secondsToTicks(sec: number): number {
  return Math.max(0, Math.floor(sec * 10_000_000));
}

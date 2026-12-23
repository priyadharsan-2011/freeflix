using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using Jellyfin.Api.Constants;
using Jellyfin.Data.Enums;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Api;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Dto;
using MediaBrowser.Model.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Api.Controllers;

/// <summary>
/// Freeflix platform information, self-registration, and branding settings controller.
/// </summary>
[Route("Freeflix")]
public class FreeflixController : BaseJellyfinApiController
{
    private const string SettingsFileName = "freeflix.json";

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static readonly object SettingsLock = new();

    private readonly IUserManager _userManager;
    private readonly IApplicationPaths _applicationPaths;

    /// <summary>
    /// Initializes a new instance of the <see cref="FreeflixController"/> class.
    /// </summary>
    /// <param name="userManager">The user manager.</param>
    /// <param name="applicationPaths">The application paths.</param>
    public FreeflixController(
        IUserManager userManager,
        IApplicationPaths applicationPaths)
    {
        _userManager = userManager;
        _applicationPaths = applicationPaths;
    }

    /// <summary>
    /// Gets public Freeflix platform branding, version, and registration info.
    /// </summary>
    /// <returns>The Freeflix platform metadata.</returns>
    [HttpGet("Info")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult<FreeflixInfoDto> GetInfo()
    {
        var settings = LoadSettings();
        var envReg = Environment.GetEnvironmentVariable("FREEFLIX_ALLOW_REGISTRATION");
        var allowRegistration = string.IsNullOrEmpty(envReg)
            ? settings.AllowSelfRegistration
            : bool.TryParse(envReg, out var parsed) && parsed;

        return Ok(new FreeflixInfoDto
        {
            ProductName = "FREEFLIX",
            Tagline = settings.Tagline,
            ServerDisplayName = settings.ServerDisplayName,
            AllowSelfRegistration = allowRegistration,
            EngineName = "Jellyfin",
            EngineLicense = "GPL-2.0-or-later",
            Attribution = "FREEFLIX is an independently branded open-source media streaming platform built on the Jellyfin media server architecture. Not officially affiliated with the Jellyfin project.",
            HasUsers = HasAnyUsers()
        });
    }

    /// <summary>
    /// Registers a new standard (non-administrator) Freeflix user account when self-registration is enabled.
    /// </summary>
    /// <param name="request">The registration details.</param>
    /// <returns>The created user summary.</returns>
    [HttpPost("Register")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserDto>> Register([FromBody, Required] FreeflixRegisterDto request)
    {
        var settings = LoadSettings();
        var envReg = Environment.GetEnvironmentVariable("FREEFLIX_ALLOW_REGISTRATION");
        var allowRegistration = string.IsNullOrEmpty(envReg)
            ? settings.AllowSelfRegistration
            : bool.TryParse(envReg, out var parsed) && parsed;

        if (!allowRegistration)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Self-registration is currently disabled by the server administrator." });
        }

        var username = request.Username?.Trim() ?? string.Empty;
        if (username.Length < 2 || username.Length > 40)
        {
            return BadRequest(new { message = "Username must be between 2 and 40 characters." });
        }

        if (string.IsNullOrEmpty(request.Password) || request.Password.Length < 4)
        {
            return BadRequest(new { message = "Password must be at least 4 characters long." });
        }

        if (_userManager.GetUserByName(username) is not null)
        {
            return Conflict(new { message = "An account with that username already exists." });
        }

        var user = await _userManager.CreateUserAsync(username).ConfigureAwait(false);
        await _userManager.ChangePassword(user.Id, request.Password).ConfigureAwait(false);

        var policy = _userManager.GetUserDto(user).Policy ?? new UserPolicy();
        policy.IsAdministrator = false;
        policy.IsHidden = false;
        policy.IsDisabled = false;
        policy.EnableAllFolders = true;
        policy.EnableMediaPlayback = true;
        policy.EnableAudioPlaybackTranscoding = true;
        policy.EnableVideoPlaybackTranscoding = true;
        policy.EnablePlaybackRemuxing = true;
        policy.EnableRemoteAccess = true;
        policy.EnableContentDownloading = false;
        policy.EnableContentDeletion = false;

        await _userManager.UpdatePolicyAsync(user.Id, policy).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, _userManager.GetUserDto(user));
    }

    /// <summary>
    /// Gets Freeflix administrator settings.
    /// </summary>
    /// <returns>The current Freeflix settings.</returns>
    [HttpGet("Settings")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult<FreeflixSettingsDto> GetSettings()
    {
        return Ok(LoadSettings());
    }

    /// <summary>
    /// Updates Freeflix administrator settings.
    /// </summary>
    /// <param name="settings">The updated settings.</param>
    /// <returns>The saved settings.</returns>
    [HttpPost("Settings")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult<FreeflixSettingsDto> UpdateSettings([FromBody, Required] FreeflixSettingsDto settings)
    {
        var sanitized = new FreeflixSettingsDto
        {
            AllowSelfRegistration = settings.AllowSelfRegistration,
            ServerDisplayName = string.IsNullOrWhiteSpace(settings.ServerDisplayName) ? "FREEFLIX" : settings.ServerDisplayName.Trim(),
            Tagline = string.IsNullOrWhiteSpace(settings.Tagline) ? "Your Entertainment. Your Library. Your Freedom." : settings.Tagline.Trim()
        };

        SaveSettings(sanitized);
        return Ok(sanitized);
    }

    private bool HasAnyUsers()
    {
        foreach (var _ in _userManager.GetUsers())
        {
            return true;
        }

        return false;
    }

    private string GetSettingsPath()
    {
        return Path.Combine(_applicationPaths.ConfigurationDirectoryPath, SettingsFileName);
    }

    private FreeflixSettingsDto LoadSettings()
    {
        lock (SettingsLock)
        {
            var path = GetSettingsPath();
            if (!System.IO.File.Exists(path))
            {
                return new FreeflixSettingsDto();
            }

            try
            {
                var json = System.IO.File.ReadAllText(path);
                return JsonSerializer.Deserialize<FreeflixSettingsDto>(json, SerializerOptions) ?? new FreeflixSettingsDto();
            }
            catch
            {
                return new FreeflixSettingsDto();
            }
        }
    }

    private void SaveSettings(FreeflixSettingsDto settings)
    {
        lock (SettingsLock)
        {
            var path = GetSettingsPath();
            Directory.CreateDirectory(_applicationPaths.ConfigurationDirectoryPath);
            var json = JsonSerializer.Serialize(settings, SerializerOptions);
            System.IO.File.WriteAllText(path, json);
        }
    }
}

/// <summary>
/// Public Freeflix platform information DTO.
/// </summary>
public class FreeflixInfoDto
{
    /// <summary>
    /// Gets or sets the product name.
    /// </summary>
    public string ProductName { get; set; } = "FREEFLIX";

    /// <summary>
    /// Gets or sets the product tagline.
    /// </summary>
    public string Tagline { get; set; } = "Your Entertainment. Your Library. Your Freedom.";

    /// <summary>
    /// Gets or sets the configured server display name.
    /// </summary>
    public string ServerDisplayName { get; set; } = "FREEFLIX";

    /// <summary>
    /// Gets or sets a value indicating whether self-registration is enabled.
    /// </summary>
    public bool AllowSelfRegistration { get; set; } = true;

    /// <summary>
    /// Gets or sets the underlying media engine name.
    /// </summary>
    public string EngineName { get; set; } = "Jellyfin";

    /// <summary>
    /// Gets or sets the underlying media engine license.
    /// </summary>
    public string EngineLicense { get; set; } = "GPL-2.0-or-later";

    /// <summary>
    /// Gets or sets the attribution statement.
    /// </summary>
    public string Attribution { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets a value indicating whether at least one user account exists.
    /// </summary>
    public bool HasUsers { get; set; }
}

/// <summary>
/// Freeflix self-registration request DTO.
/// </summary>
public class FreeflixRegisterDto
{
    /// <summary>
    /// Gets or sets the requested username.
    /// </summary>
    [Required]
    public string Username { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the requested password.
    /// </summary>
    [Required]
    public string Password { get; set; } = string.Empty;
}

/// <summary>
/// Freeflix persisted settings DTO.
/// </summary>
public class FreeflixSettingsDto
{
    /// <summary>
    /// Gets or sets a value indicating whether self-registration is allowed.
    /// </summary>
    public bool AllowSelfRegistration { get; set; } = true;

    /// <summary>
    /// Gets or sets the server display name shown in the Freeflix UI.
    /// </summary>
    public string ServerDisplayName { get; set; } = "FREEFLIX";

    /// <summary>
    /// Gets or sets the tagline shown in the Freeflix UI.
    /// </summary>
    public string Tagline { get; set; } = "Your Entertainment. Your Library. Your Freedom.";
}

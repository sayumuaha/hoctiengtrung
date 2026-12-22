param(
  [int]$Port = 8765
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.ico'  = 'image/x-icon'
  '.txt'  = 'text/plain; charset=utf-8'
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "Han Ngu Studio dang chay tai: $Prefix" -ForegroundColor Green
Write-Host "Nhan Ctrl+C de dung server." -ForegroundColor Gray

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Request = $Context.Request
    $Response = $Context.Response

    try {
      $RelPath = [Uri]::UnescapeDataString($Request.Url.AbsolutePath).TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($RelPath)) {
        $RelPath = 'index.html'
      }

      $Candidate = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))
      $RootFull = [System.IO.Path]::GetFullPath($Root)

      if (-not $Candidate.StartsWith($RootFull, [StringComparison]::OrdinalIgnoreCase)) {
        $Response.StatusCode = 403
        $Bytes = [Text.Encoding]::UTF8.GetBytes('Forbidden')
        $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      }
      elseif (Test-Path -Path $Candidate -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($Candidate).ToLowerInvariant()
        $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
        $Response.ContentType = $ContentType
        $Response.Headers.Add('Cache-Control', 'no-store')
        $Bytes = [System.IO.File]::ReadAllBytes($Candidate)
        $Response.ContentLength64 = $Bytes.Length
        $Response.StatusCode = 200
        $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      }
      else {
        $Response.StatusCode = 404
        $Bytes = [Text.Encoding]::UTF8.GetBytes('Not Found')
        $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      }
    }
    finally {
      $Response.OutputStream.Close()
    }
  }
}
finally {
  if ($Listener.IsListening) {
    $Listener.Stop()
  }
  $Listener.Close()
}

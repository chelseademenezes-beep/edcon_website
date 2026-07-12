$root = "C:\Users\Chelsea\Desktop\Claude\edcon-redesign"
$port = 8843
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "Serving $root on http://localhost:$port/ (concurrent, up to 8 requests)"

$mime = @{
  ".html" = "text/html"; ".css" = "text/css"; ".js" = "application/javascript";
  ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg"; ".svg" = "image/svg+xml";
  ".gif" = "image/gif"; ".ico" = "image/x-icon"; ".mp4" = "video/mp4"; ".mov" = "video/quicktime"
}

$runspacePool = [runspacefactory]::CreateRunspacePool(1, 8)
$runspacePool.Open()

$handlerScript = {
  param($context, $root, $mime)
  $request = $context.Request
  $response = $context.Response
  try {
    $path = $request.Url.LocalPath
    if ($path -eq "/") { $path = "/index.html" }
    $filePath = Join-Path $root $path.TrimStart("/")

    if (Test-Path $filePath -PathType Leaf) {
      $ext = [System.IO.Path]::GetExtension($filePath)
      $contentType = $mime[$ext]
      if (-not $contentType) { $contentType = "application/octet-stream" }
      $response.ContentType = $contentType
      $response.Headers.Add("Accept-Ranges", "bytes")

      $fileInfo = Get-Item $filePath
      $fileLength = $fileInfo.Length
      $rangeHeader = $request.Headers["Range"]

      if ($rangeHeader -and $rangeHeader -match "bytes=(\d*)-(\d*)") {
        $start = if ($matches[1]) { [int64]$matches[1] } else { 0 }
        $end = if ($matches[2]) { [int64]$matches[2] } else { $fileLength - 1 }
        if ($end -ge $fileLength) { $end = $fileLength - 1 }
        $chunkLength = $end - $start + 1

        $response.StatusCode = 206
        $response.Headers.Add("Content-Range", "bytes $start-$end/$fileLength")
        $response.ContentLength64 = $chunkLength

        $stream = [System.IO.File]::OpenRead($filePath)
        $stream.Seek($start, [System.IO.SeekOrigin]::Begin) | Out-Null
        $buffer = New-Object byte[] 65536
        $remaining = $chunkLength
        while ($remaining -gt 0) {
          $toRead = [Math]::Min($buffer.Length, $remaining)
          $read = $stream.Read($buffer, 0, $toRead)
          if ($read -le 0) { break }
          $response.OutputStream.Write($buffer, 0, $read)
          $remaining -= $read
        }
        $stream.Close()
      } else {
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
      }
    } else {
      $response.StatusCode = 404
      $notFound = [System.Text.Encoding]::UTF8.GetBytes("Not found")
      $response.OutputStream.Write($notFound, 0, $notFound.Length)
    }
  } catch {
  } finally {
    $response.OutputStream.Close()
  }
}

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $ps = [powershell]::Create()
  $ps.RunspacePool = $runspacePool
  [void]$ps.AddScript($handlerScript).AddArgument($context).AddArgument($root).AddArgument($mime)
  $ps.BeginInvoke() | Out-Null
}

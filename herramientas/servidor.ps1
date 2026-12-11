# Servidor local sencillo para probar Asta en http://localhost:8080/
# Uso:  powershell -ExecutionPolicy Bypass -File herramientas/servidor.ps1 [-Puerto 8080]
param([int]$Puerto = 8080)

$raiz = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (-not $raiz.EndsWith([IO.Path]::DirectorySeparatorChar)) { $raiz += [IO.Path]::DirectorySeparatorChar }

$tipos = @{
  '.html'        = 'text/html; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.js'          = 'text/javascript; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.ico'         = 'image/x-icon'
  '.md'          = 'text/plain; charset=utf-8'
  '.txt'         = 'text/plain; charset=utf-8'
  '.jpg'         = 'image/jpeg'
  '.jpeg'        = 'image/jpeg'
  '.webp'        = 'image/webp'
  '.woff2'       = 'font/woff2'
  '.mp4'         = 'video/mp4'
}

$http = New-Object System.Net.HttpListener
$http.Prefixes.Add("http://localhost:$Puerto/")
$http.Start()
Write-Host "Asta en http://localhost:$Puerto/  (Ctrl+C para parar)"

try {
  while ($http.IsListening) {
    $ctx = $http.GetContext()
    try {
      $resp = $ctx.Response
      $resp.Headers.Add('Cache-Control', 'no-store')
      $ruta = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      if ($ruta -eq '' -or $ruta.EndsWith('/')) { $ruta += 'index.html' }
      $archivo = [IO.Path]::GetFullPath((Join-Path $raiz $ruta))
      if ($archivo.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $archivo -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($archivo)
        $ext = [IO.Path]::GetExtension($archivo).ToLowerInvariant()
        if ($tipos.ContainsKey($ext)) { $resp.ContentType = $tipos[$ext] } else { $resp.ContentType = 'application/octet-stream' }
        $resp.ContentLength64 = $bytes.Length
        if ($ctx.Request.HttpMethod -ne 'HEAD') { $resp.OutputStream.Write($bytes, 0, $bytes.Length) }
        Write-Host "200 /$ruta"
      } else {
        $resp.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes('No encontrado')
        $resp.ContentType = 'text/plain; charset=utf-8'
        $resp.ContentLength64 = $bytes.Length
        $resp.OutputStream.Write($bytes, 0, $bytes.Length)
        Write-Host "404 /$ruta"
      }
    } catch {
      Write-Host "Error atendiendo la peticion: $($_.Exception.Message)"
    } finally {
      try { $ctx.Response.Close() } catch { }
    }
  }
} finally {
  $http.Stop()
}

$missing = Get-Content 'E:\Sky Cotl Music\analysis\clone-missing-refs.txt'
$missing | ForEach-Object {
  $u = $_
  if ($u -match '\$\{') { "TEMPLATE $u"; return }
  $src = Join-Path 'E:\Sky Cotl Music\analysis\src' ($u -replace '^/_app/immutable/','' -replace '/','\')
  $site = Join-Path 'E:\Sky Cotl Music\analysis\site-assets' ($u.TrimStart('/') -replace '/','\')
  $clone = Join-Path 'E:\Sky Cotl Music\clone' ($u.TrimStart('/') -replace '/','\')
  $sExists = Test-Path $src
  $siteExists = Test-Path $site
  $cExists = Test-Path $clone
  "MISSING $u | src=$sExists site=$siteExists clone=$cExists"
}

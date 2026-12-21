<?php
// api-php/lib/koi_link.php
//
// A fish that belongs to a breeding session (Data Ikan > Indukan/Breeding, saved in koi.parent_info as
// "BR260903 - Nama sesi | Female: ... | Male: ...") does not choose its own Bloodline and Ternakan:
//   Bloodline = the session's title (breeding_batches.session_name)
//   Ternakan  = the program's name (app_settings brand_name, "Nama program" in Master Akun)
// These functions keep the stored values in line with that, whenever a fish is saved, a session is renamed or the
// program name changes. Every function takes the PDO to use so the schema check (lib/db.php) can call them too.

// "BR260903 - Nama sesi | Female: X | Male: Y" -> [ "BR260903 - Nama sesi", " | Female: X | Male: Y" ]
function koi_split_parent_info(string $info): array {
    if (preg_match('/^(.*?)(\s*\|?\s*Female:.*)$/is', $info, $m)) return [trim($m[1]), $m[2]];
    if (preg_match('/^(.*?)(\s*\|?\s*Male:.*)$/is', $info, $m)) return [trim($m[1]), $m[2]];
    return [trim($info), ''];
}

function koi_session_code_of(string $info): string {
    [$parent] = koi_split_parent_info($info);
    return preg_match('/^(\S+)/u', $parent, $m) ? $m[1] : '';
}

function koi_decode_parent_entries($value): array {
    if (is_string($value)) $value = json_decode($value, true);
    if (is_string($value)) $value = json_decode($value, true);
    if (!is_array($value)) return [];
    return array_values(array_filter($value, 'is_array'));
}

function koi_parent_token_norm(string $value): string {
    $value = mb_strtolower(trim($value));
    $value = preg_replace('/[\s\x{00A0}]+/u', ' ', $value);
    return trim((string)$value);
}

function koi_parent_token_loose(string $value): string {
    $value = koi_parent_token_norm($value);
    $value = preg_replace('/\s*[-–—:]\s*/u', ' ', $value);
    $value = preg_replace('/[^\p{L}\p{N}]+/u', ' ', (string)$value);
    return trim((string)preg_replace('/\s+/u', ' ', (string)$value));
}

// The selected male in the tail of parent_info (" | Female: ... | Male: X")
function koi_parent_info_male(string $tail): string {
    return preg_match('/(?:^|\|)\s*Male:\s*(.*)$/is', trim($tail), $m) ? trim($m[1]) : '';
}

function koi_male_entry_tokens(array $entry, array $koiCodes = []): array {
    $tokens = [];
    $add = static function ($value) use (&$tokens): void {
        $value = trim((string)$value);
        if ($value !== '') $tokens[] = $value;
    };
    $label = trim((string)($entry['label'] ?? ''));
    if ($label !== '') {
        $add($label);
        foreach ([
            preg_split('/\s+[-–—]\s+/u', $label),
            preg_split('/\s+/u', $label),
        ] as $parts) {
            if (is_array($parts) && isset($parts[0])) $add($parts[0]);
        }
    }
    $id = trim((string)($entry['koi_id'] ?? ''));
    if ($id !== '') {
        $add($id);
        if (isset($koiCodes[$id])) $add($koiCodes[$id]);
    }
    $add($entry['code'] ?? '');
    return array_values(array_unique($tokens));
}

// The male entry chosen in parent_info, if it matches one of the session's males (by id, code or label).
function koi_match_male_entry(array $entries, string $maleValue, array $koiCodes = []): ?array {
    $token = koi_parent_token_norm($maleValue);
    if ($token === '' || $token === '-' || $token === 'mix') return null;
    $looseToken = koi_parent_token_loose($token);
    foreach ($entries as $entry) {
        if (!is_array($entry)) continue;
        foreach (koi_male_entry_tokens($entry, $koiCodes) as $alias) {
            $normAlias = koi_parent_token_norm($alias);
            if ($normAlias === '') continue;
            if ($normAlias === $token) return $entry;
            $looseAlias = koi_parent_token_loose($alias);
            if ($looseAlias !== '' && $looseToken !== '' && $looseAlias === $looseToken) return $entry;
            if (str_starts_with($token, $normAlias) && preg_match('/^[\s\-–—:]/u', substr($token, strlen($normAlias)))) return $entry;
        }
    }
    return null;
}

function koi_program_name(PDO $pdo): string {
    $stmt = $pdo->prepare("SELECT value FROM app_settings WHERE `key` = 'brand_name'");
    $stmt->execute();
    $row = $stmt->fetch();
    return trim((string)($row['value'] ?? ''));
}

// Brings Bloodline, Ternakan and the session label inside parent_info in line with the sessions.
// $ids = only these fish (null = every fish); $renames = ['OLDCODE' => 'NEWCODE'] for a session whose code just changed;
// $dry = only count and list, change nothing. Returns ['checked' => n, 'changed' => n, 'rows' => [[code, field, from, to], ...]].
function koi_sync_session_links(PDO $pdo, ?array $ids = null, array $renames = [], bool $dry = false): array {
    $sessions = [];
    $entryIds = [];
    foreach ($pdo->query('SELECT batch_code, session_name, male_parent_entries FROM breeding_batches')->fetchAll() as $row) {
        $row['male_parent_entries'] = koi_decode_parent_entries($row['male_parent_entries'] ?? '');
        foreach ($row['male_parent_entries'] as $entry) {
            $id = (int)($entry['koi_id'] ?? 0);
            if ($id > 0) $entryIds[$id] = true;
        }
        $sessions[mb_strtolower((string)$row['batch_code'])] = $row;
    }
    $koiCodes = [];
    foreach (array_chunk(array_keys($entryIds), 500) as $chunk) {
        $marks = implode(',', array_fill(0, count($chunk), '?'));
        $codeStmt = $pdo->prepare("SELECT id, code FROM koi WHERE id IN ($marks)");
        $codeStmt->execute($chunk);
        foreach ($codeStmt->fetchAll() as $codeRow) $koiCodes[(string)$codeRow['id']] = (string)$codeRow['code'];
    }
    $renameMap = [];
    foreach ($renames as $old => $new) $renameMap[mb_strtolower((string)$old)] = mb_strtolower((string)$new);
    $program = koi_program_name($pdo);

    $sql = "SELECT id, code, parent_info, bloodline, farm_name FROM koi WHERE parent_info IS NOT NULL AND parent_info <> ''";
    $params = [];
    if ($ids !== null) {
        $ids = array_values(array_filter(array_map('intval', $ids), fn($id) => $id > 0));
        if (!$ids) return ['checked' => 0, 'changed' => 0, 'rows' => []];
        $sql .= ' AND id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')';
        $params = $ids;
    }
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $update = $pdo->prepare('UPDATE koi SET bloodline = ?, farm_name = ?, parent_info = ? WHERE id = ?');

    $checked = 0;
    $changed = 0;
    $rows = [];
    foreach ($stmt->fetchAll() as $koi) {
        $info = (string)$koi['parent_info'];
        $key = mb_strtolower(koi_session_code_of($info));
        $key = $renameMap[$key] ?? $key;
        if ($key === '' || !isset($sessions[$key])) continue;
        $checked++;
        $session = $sessions[$key];
        $title = trim((string)$session['session_name']);
        [, $tail] = koi_split_parent_info($info);
        $maleEntry = koi_match_male_entry($session['male_parent_entries'], koi_parent_info_male($tail), $koiCodes);
        $special = $maleEntry ? trim((string)($maleEntry['session_name'] ?? '')) : '';
        $effectiveName = $special !== '' ? $special : $title;

        $bloodline = $effectiveName !== '' ? $effectiveName : (string)$koi['bloodline'];
        $farm = $program !== '' ? $program : (string)$koi['farm_name'];
        $label = $session['batch_code'] . ($effectiveName !== '' ? ' - ' . $effectiveName : '');
        $newInfo = $label . $tail;

        $diff = [];
        if ((string)$koi['bloodline'] !== $bloodline) $diff[] = ['bloodline', $koi['bloodline'], $bloodline];
        if ((string)$koi['farm_name'] !== $farm) $diff[] = ['farm_name', $koi['farm_name'], $farm];
        if ($info !== $newInfo) $diff[] = ['parent_info', $info, $newInfo];
        if (!$diff) continue;

        $changed++;
        foreach ($diff as $d) $rows[] = [$koi['code'], $d[0], $d[1], $d[2]];
        if (!$dry) $update->execute([$bloodline, $farm, $newInfo, $koi['id']]);
    }
    return ['checked' => $checked, 'changed' => $changed, 'rows' => $rows];
}

// One time, after the update that introduced the rule: fish saved earlier with a hand-typed Bloodline/Ternakan are brought in line.
function ensure_koi_session_link_backfill(PDO $pdo): void {
    try {
        $stmt = $pdo->prepare("SELECT value FROM app_settings WHERE `key` = 'koi_session_link_v1'");
        $stmt->execute();
        if ($stmt->fetch()) return;
        koi_sync_session_links($pdo);
        $pdo->prepare("INSERT INTO app_settings (`key`, value) VALUES ('koi_session_link_v1', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)")->execute([date('Y-m-d H:i:s')]);
    } catch (Throwable $e) {
        error_log('[nishikigoi-api] koi session link backfill failed: ' . $e->getMessage());
    }
}

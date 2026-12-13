<?php
/*
This model stores signed-in user tokens.
AI contribution: 36%; Personal effort: 64%.
I asked AI to review how this file supports signed-in user tokens.
The key lesson was to verify signed-in user tokens instead of trusting assumptions.
*/

namespace App\Models;

use Laravel\Sanctum\PersonalAccessToken as SanctumPersonalAccessToken;

class PersonalAccessToken extends SanctumPersonalAccessToken
{
    protected $table = 'fn_personal_access_tokens';
}
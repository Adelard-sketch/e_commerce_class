<?php
/*
This file lists the app services Laravel should start.
AI contribution: 10%; Personal effort: 90%.
AI helped me identify which service providers this app needs.
I learned providers tell Laravel which app services to start.
*/

use App\Core\Providers\AppServiceProvider;

return [
    AppServiceProvider::class,
];

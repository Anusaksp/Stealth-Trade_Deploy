<?php

return [

    // ชื่อที่ใช้ล็อกอินหน้า /admin
    'username' => env('ADMIN_USERNAME', 'admin'),

    // ในเครื่องใช้ admin1234 ให้เอง ส่วนเว็บจริงต้องตั้ง ADMIN_PASSWORD บนโฮสต์
    'password' => env('ADMIN_PASSWORD', in_array(env('APP_ENV'), ['local', 'testing'], true) ? 'admin1234' : null),

];

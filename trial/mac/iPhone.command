#!/usr/bin/perl
# Device preview on a trusted private Wi-Fi only. Three fixed resources, random URL,
# automatic shutdown after 20 minutes. No other filesystem or form endpoints.
use strict;
use warnings;
use FindBin;
use IO::Socket::INET;
$|=1;
my $host;
if ($^O eq 'darwin'){
    for my $nic ('en0','en1','en2','en3','en4','en5','en6','en7','en8'){
        my $address = qx(/usr/sbin/ipconfig getifaddr $nic 2>/dev/null);
        chomp $address;
        if ($address =~ /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/ && $address =~ /^[0-9.]+$/){
            $host=$address;
            last;
        }
    }
    die "Подключите Mac к домашней сети Wi-Fi.\n" unless $host;
} else {
    $host='127.0.0.1';
}
my $listener=IO::Socket::INET->new(LocalAddr=>$host, LocalPort=>0, Proto=>'tcp', Listen=>8) or die "$!";
my $random;
open my $dev,'<:raw','/dev/urandom' or die "$!";
read($dev,$random,16)==16 or die "$!";
my $nonce=unpack('H*',$random);
my $port=$listener->sockport;
my $url="http://$host:$port/$nonce/";
sub load_file {
    open my $f,'<:raw',"$FindBin::Bin/$_[0]" or die "$!";
    local $/; return scalar <$f>;
}
my $html=load_file('index.html');
my $study=load_file('hedgehog/index.html');
my $qr=load_file('pair.html');
$qr=~s/__URL__/$url/g;
print "На iPhone откройте в Safari\n$url\n\nДействует 20 минут в вашей сети. Для остановки нажмите Ctrl+C.\n";
system('/usr/bin/open',"${url}qr") if $^O eq 'darwin';
$SIG{PIPE}='IGNORE';
my $end=time()+1200;
while(time()<$end){
    my $client;
    eval{
        local $SIG{ALRM}=sub{die "timeout\n"};
        alarm($end-time() || 1);
        $client=$listener->accept();
        alarm 6;
        my $line=<$client> // '';
        while(my $header=<$client>){last if $header =~ /^\r?\n$/}
        my $path=($line =~ /^GET (\S+) HTTP/)[0] // '';
        $path =~ s/\?.*$//;
        my $body=($path eq "/$nonce/" || $path eq "/$nonce/index.html") ? $html :
            $path eq "/$nonce/hedgehog/index.html" ? $study :
            $path eq "/$nonce/qr" ? $qr : '';
        my $status=length($body)?'200 OK':'404 Not Found';
        print $client "HTTP/1.1 $status\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: ".length($body)."\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n$body";
    };
    alarm 0;
    close $client if $client;
}

UPDATE `child_credentials` SET `username` = REPLACE(`username`, '-', '_') WHERE `username` <> REPLACE(`username`, '-', '_');

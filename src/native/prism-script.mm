// AppleScript for Prism (0.1 Beta). Prism.sdef names PrismScriptCommand as the class behind every Prism command. Cocoa
// looks the class up by name when the first script arrives, so defining it in this addon (loaded at launch) is enough.
// A command is suspended, handed to JavaScript (src/apple-script.cjs) as JSON through a thread-safe function, and
// resumed when JavaScript calls reply(id, resultJSON, error). Everything runs on the main thread.
#import <Cocoa/Cocoa.h>
#include <node_api.h>
#include <string>

static napi_threadsafe_function handler=nullptr;
static NSMutableDictionary<NSNumber*,NSScriptCommand*>* waiting=nil;
static int64_t nextRequest=1;
struct Request{int64_t id;std::string json;};

static id jsonSafe(id value){
  if(!value||value==[NSNull null])return [NSNull null];
  if([value isKindOfClass:[NSString class]]||[value isKindOfClass:[NSNumber class]])return value;
  if([value isKindOfClass:[NSURL class]])return [(NSURL*)value absoluteString];
  return [value description];
}

@interface PrismScriptCommand : NSScriptCommand
@end
@implementation PrismScriptCommand
- (id)performDefaultImplementation {
  if(!handler){[self setScriptErrorNumber:-1708];[self setScriptErrorString:@"Prism is still starting. Try again in a moment."];return nil;}
  NSMutableDictionary* payload=[NSMutableDictionary dictionary];
  payload[@"command"]=self.commandDescription.commandName?:@"";
  // The event code ("PrsmOpnT") identifies the command whatever Cocoa calls it.
  FourCharCode cls=self.commandDescription.appleEventClassCode,code=self.commandDescription.appleEventCode;
  char fourcc[9]={(char)(cls>>24),(char)(cls>>16),(char)(cls>>8),(char)cls,(char)(code>>24),(char)(code>>16),(char)(code>>8),(char)code,0};
  payload[@"code"]=[[NSString alloc] initWithBytes:fourcc length:8 encoding:NSMacOSRomanStringEncoding]?:@"";
  payload[@"direct"]=jsonSafe(self.directParameter);
  NSMutableDictionary* args=[NSMutableDictionary dictionary];
  [self.evaluatedArguments enumerateKeysAndObjectsUsingBlock:^(NSString* key,id obj,BOOL*){if(![key isEqualToString:@""])args[key]=jsonSafe(obj);}];
  payload[@"args"]=args;
  NSData* data=[NSJSONSerialization dataWithJSONObject:payload options:0 error:nil];
  if(!data){[self setScriptErrorNumber:-1700];[self setScriptErrorString:@"Prism could not read this command."];return nil;}
  int64_t requestId=nextRequest++;
  if(!waiting)waiting=[NSMutableDictionary dictionary];
  waiting[@(requestId)]=self;
  [self suspendExecution];
  auto* request=new Request{requestId,std::string((const char*)data.bytes,data.length)};
  if(napi_call_threadsafe_function(handler,request,napi_tsfn_nonblocking)!=napi_ok){
    delete request;[waiting removeObjectForKey:@(requestId)];
    [self setScriptErrorNumber:-1708];[self setScriptErrorString:@"Prism is busy. Try again."];[self resumeExecutionWithResult:nil];
  }
  return nil;
}
@end

static void callJS(napi_env env,napi_value callback,void*,void* data){
  auto* request=static_cast<Request*>(data);
  if(env&&callback){napi_value args[2],global;napi_create_int64(env,request->id,&args[0]);napi_create_string_utf8(env,request->json.c_str(),request->json.size(),&args[1]);napi_get_global(env,&global);napi_call_function(env,global,callback,2,args,nullptr);}
  delete request;
}

static std::string stringArg(napi_env env,napi_value value){
  napi_valuetype type;napi_typeof(env,value,&type);if(type!=napi_string)return "";
  size_t size=0;napi_get_value_string_utf8(env,value,nullptr,0,&size);std::string out(size,'\0');napi_get_value_string_utf8(env,value,out.data(),size+1,&size);return out;
}

// start(handler): handler(id, json) is called for each command.
static napi_value Start(napi_env env,napi_callback_info info){
  size_t argc=1;napi_value argv[1];napi_get_cb_info(env,info,&argc,argv,nullptr,nullptr);
  if(argc<1)return nullptr;
  if(handler){napi_release_threadsafe_function(handler,napi_tsfn_abort);handler=nullptr;}
  napi_value name;napi_create_string_utf8(env,"prism-script",NAPI_AUTO_LENGTH,&name);
  napi_create_threadsafe_function(env,argv[0],nullptr,name,0,1,nullptr,nullptr,nullptr,callJS,&handler);
  napi_unref_threadsafe_function(env,handler);
  napi_value ok;napi_get_boolean(env,NSClassFromString(@"PrismScriptCommand")!=nil,&ok);return ok;
}

// reply(id, resultJSON, errorMessage): resumes the waiting command with the result, or fails it with the message.
static napi_value Reply(napi_env env,napi_callback_info info){
  size_t argc=3;napi_value argv[3];napi_get_cb_info(env,info,&argc,argv,nullptr,nullptr);
  if(argc<1)return nullptr;int64_t requestId=0;napi_get_value_int64(env,argv[0],&requestId);
  NSScriptCommand* command=waiting[@(requestId)];if(!command)return nullptr;[waiting removeObjectForKey:@(requestId)];
  std::string error=argc>2?stringArg(env,argv[2]):"";
  if(!error.empty()){[command setScriptErrorNumber:-10000];[command setScriptErrorString:[NSString stringWithUTF8String:error.c_str()]?:@"Prism could not do that."];[command resumeExecutionWithResult:nil];return nullptr;}
  std::string json=argc>1?stringArg(env,argv[1]):"";id result=nil;
  if(!json.empty()){NSData* data=[NSData dataWithBytes:json.data() length:json.size()];result=[NSJSONSerialization JSONObjectWithData:data options:NSJSONReadingFragmentsAllowed error:nil];if(result==[NSNull null])result=nil;}
  [command resumeExecutionWithResult:result];
  return nullptr;
}

static napi_value Init(napi_env env,napi_value exports){
  napi_value start,reply;napi_create_function(env,"start",NAPI_AUTO_LENGTH,Start,nullptr,&start);napi_create_function(env,"reply",NAPI_AUTO_LENGTH,Reply,nullptr,&reply);
  napi_set_named_property(env,exports,"start",start);napi_set_named_property(env,exports,"reply",reply);return exports;
}
NAPI_MODULE(NODE_GYP_MODULE_NAME,Init)
